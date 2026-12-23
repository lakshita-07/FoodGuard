from __future__ import annotations

import os
import threading
import time
from collections import deque
from pathlib import Path

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, ConfigDict, Field

from foodkeeper import PRODUCTS, get_options
from safety_rules import assess_food

BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env")
cors_origins = [
    origin.strip()
    for origin in os.getenv("CORS_ORIGINS", "http://localhost:5173").split(",")
    if origin.strip()
]
app = FastAPI(title="FoodGuard API")
app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)

rate_limit = int(os.getenv("PREDICT_RATE_LIMIT_PER_MINUTE", "30"))
rate_windows: dict[str, deque[float]] = {}
rate_windows_lock = threading.Lock()


class FoodInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    food_id: int = Field(gt=0)
    temperature: float = Field(ge=-100, le=100, allow_inf_nan=False)
    days_stored: float = Field(ge=0, le=36500, allow_inf_nan=False)


def check_rate_limit(client_ip: str, now: float | None = None) -> None:
    current_time = time.monotonic() if now is None else now
    cutoff = current_time - 60
    with rate_windows_lock:
        if client_ip not in rate_windows and len(rate_windows) >= 10000:
            expired = [
                ip
                for ip, window in rate_windows.items()
                if not window or window[-1] <= cutoff
            ]
            for ip in expired:
                rate_windows.pop(ip, None)
            if len(rate_windows) >= 10000:
                raise HTTPException(
                    status_code=503,
                    detail="The assessment service is temporarily at capacity.",
                    headers={"Retry-After": "60"},
                )

        requests = rate_windows.setdefault(client_ip, deque())
        while requests and requests[0] <= cutoff:
            requests.popleft()
        if len(requests) >= rate_limit:
            retry_after = max(1, int(requests[0] + 60 - current_time))
            raise HTTPException(
                status_code=429,
                detail="Too many assessments. Please wait before trying again.",
                headers={"Retry-After": str(retry_after)},
            )
        requests.append(current_time)


@app.get("/")
def home():
    return {"message": "FoodGuard API is running"}


@app.get("/health")
def health():
    return {"status": "ok"}


@app.get("/options")
def options():
    return get_options()


@app.post("/predict")
def predict(data: FoodInput, request: Request):
    client_ip = request.client.host if request.client else "unknown"
    check_rate_limit(client_ip)
    product = PRODUCTS.get(data.food_id)
    if product is None:
        raise HTTPException(status_code=422, detail="Choose a valid food item from /options.")
    assessment = assess_food(product, data.temperature, data.days_stored)
    return {
        "food": product["display_name"],
        "category": product["category"],
        **assessment,
        "explanation": f"{assessment['basis']}\n{assessment['recommendation']}",
    }
