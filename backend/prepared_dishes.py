from __future__ import annotations

from typing import Optional

FSSAI_HOME_GUIDE = (
    "https://sharefood.eatrightindia.gov.in/pdf/Guidance-Document-for-home.pdf"
)
FSSAI_FOOD_HANDLING_GUIDE = (
    "https://www.fssai.gov.in/upload/knowledge_hub/1703415b34b13318ad0Bhog%20Manual.pdf"
)
FSSAI_COLD_MAX_C = 5
FSSAI_FROZEN_MAX_C = -18
FSSAI_HOT_HOLD_MIN_C = 60
FSSAI_DANGER_ZONE_MAX_HOURS = 4
COOKED_FOOD_EARLY_COLD_GUIDE_HOURS = 12
COOKED_FOOD_LATE_COLD_GUIDE_HOURS = 24


def assess_prepared_dish(
    dish_name: str,
    storage_temperature_c: float,
    hours_since_prepared: Optional[float],
    hours_in_danger_zone: Optional[float],
    cold_storage_confirmed: Optional[bool],
) -> dict:
    """Apply general FSSAI home guidance without inferring safety from a recipe."""
    result = {
        "food": dish_name,
        "decision": "Need more information",
        "basis": "",
        "recommendation": "",
        "confidence_note": (
            "This is general FSSAI home-storage guidance, not a recipe-specific shelf-life test. "
            "A temperature reading cannot prove the dish was handled safely throughout."
        ),
        "source": FSSAI_HOME_GUIDE,
        "secondary_source": FSSAI_FOOD_HANDLING_GUIDE,
        "storage_guidance": (
            "FSSAI Eat Right India lists cooked food at 12–24 hours refrigerated "
            "and 4–6 hours at room temperature. FoodGuard uses the shorter end as a cautious guide."
        ),
        "hours_remaining": None,
    }

    if hours_in_danger_zone is None:
        result["basis"] = "The time the dish spent between 5°C and 60°C is unknown."
        result["recommendation"] = (
            "FoodGuard cannot make a reliable storage assessment without that history. "
            "If you cannot confirm how long it was in this temperature range, do not rely on an estimated use-by time."
        )
        return result

    if hours_in_danger_zone > FSSAI_DANGER_ZONE_MAX_HOURS:
        result.update(
            decision="Discard",
            basis=(
                f"The reported time between 5°C and 60°C is {hours_in_danger_zone:g} hours, "
                "past the 4-hour cautious limit used from FSSAI guidance."
            ),
            recommendation="Discard the dish. Cooling or reheating it now does not undo the earlier storage history.",
            storage_guidance=None,
        )
        return result

    if storage_temperature_c <= FSSAI_FROZEN_MAX_C:
        if cold_storage_confirmed is not True:
            result["basis"] = "The current reading is at or below -18°C, but continuous frozen storage is not confirmed."
            result["recommendation"] = (
                "FoodGuard cannot estimate a storage window unless you can confirm it stayed frozen continuously."
            )
            return result
        result.update(
            decision="Frozen storage",
            basis="The dish is reported frozen continuously at or below -18°C.",
            recommendation=(
                "Keep it frozen. FoodGuard does not assign a recipe-specific use-by date; "
                "follow any applicable food or package instructions."
            ),
            storage_guidance="FSSAI storage guidance sets frozen food at -18°C or below.",
        )
        return result

    if storage_temperature_c <= FSSAI_COLD_MAX_C:
        if cold_storage_confirmed is not True:
            result["basis"] = "The current reading is at or below 5°C, but continuous refrigerated storage is not confirmed."
            result["recommendation"] = (
                "FoodGuard cannot estimate how much of the refrigerated guidance window remains. "
                "Confirm the dish stayed at or below 5°C after it was chilled."
            )
            return result
        if hours_since_prepared is None:
            result["basis"] = "Continuous refrigeration at or below 5°C is reported, but the preparation time is unknown."
            result["recommendation"] = (
                "FoodGuard cannot calculate a remaining use-by window without the preparation time. "
                "Do not use an estimated date."
            )
            return result
        if hours_since_prepared > COOKED_FOOD_LATE_COLD_GUIDE_HOURS:
            result.update(
                decision="Discard",
                basis=(
                    f"The dish was prepared {hours_since_prepared:g} hours ago, beyond "
                    "the 12–24 hour refrigerated cooked-food range in the FSSAI home guide."
                ),
                recommendation="Discard the dish.",
                storage_guidance=None,
                hours_remaining=0,
            )
        elif hours_since_prepared >= COOKED_FOOD_EARLY_COLD_GUIDE_HOURS:
            result.update(
                decision="Use promptly",
                basis=(
                    f"The dish was prepared {hours_since_prepared:g} hours ago and is past "
                    "the cautious 12-hour point in the FSSAI home guide's 12–24 hour refrigerated range."
                ),
                recommendation=(
                    "Use it now if it was cooled quickly and stayed at or below 5°C. "
                    "Do not keep it beyond 24 hours from preparation."
                ),
                hours_remaining=0,
            )
        else:
            hours_remaining = COOKED_FOOD_EARLY_COLD_GUIDE_HOURS - hours_since_prepared
            result.update(
                decision="Within cautious guide",
                basis=(
                    f"The dish was prepared {hours_since_prepared:g} hours ago and is reported "
                    "continuously refrigerated at or below 5°C. The FSSAI home guide lists 12–24 hours."
                ),
                recommendation=(
                    f"Use within about {hours_remaining:g} more hours to stay within the cautious "
                    "12-hour end of that general range. This is guidance, not a safety guarantee."
                ),
                hours_remaining=hours_remaining,
            )
        return result

    if storage_temperature_c < FSSAI_HOT_HOLD_MIN_C:
        result.update(
            decision="Chill now",
            basis=(
                f"The current reading is {storage_temperature_c:g}°C, within FSSAI's 5–60°C "
                "temperature danger zone. The reported exposure is not over the 4-hour cautious limit."
            ),
            recommendation=(
                "Move the dish into a refrigerator at or below 5°C now. FoodGuard cannot estimate "
                "a refrigerated use-by window from a room-temperature reading."
            ),
        )
        return result

    result.update(
        decision="Hot holding only",
        basis="The current reading is at or above 60°C, FSSAI's hot-holding threshold.",
        recommendation=(
            "This reading alone cannot confirm the dish stayed hot throughout. Keep it continuously "
            "at or above 60°C while serving, or cool it quickly and refrigerate it at or below 5°C."
        ),
        storage_guidance="FSSAI guidance: keep hot food at or above 60°C and chilled food below 5°C.",
    )
    return result
