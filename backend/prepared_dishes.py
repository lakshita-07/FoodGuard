from __future__ import annotations

CONSERVATIVE_GUIDANCE_HOURS = 72
LATEST_GUIDANCE_HOURS = 96
REFRIGERATOR_MAX_C = 4
FREEZER_MAX_C = -18
HOT_DAY_C = 32.2
LEFTOVER_SOURCE = "https://www.foodsafety.gov/food-safety-charts/cold-food-storage-charts"


def assess_prepared_dish(
    dish_name: str,
    ingredients: str,
    storage_temperature_c: float,
    hours_since_prepared: float | None,
    hours_unrefrigerated: float | None,
    hot_environment: bool,
) -> dict:
    """Give cautious, general leftover guidance from reported storage conditions."""
    result = {
        "food": dish_name,
        "ingredients": ingredients,
        "risk": "Unknown",
        "basis": "",
        "recommendation": "",
        "confidence": "Limited",
        "confidence_note": (
            "This is general cooked-leftover guidance. Ingredient names alone cannot "
            "confirm a dish's safety or exact shelf life."
        ),
        "source": LEFTOVER_SOURCE,
        "storage_guidance": "Refrigerate cooked leftovers promptly and use within 3–4 days.",
        "hours_remaining": None,
        "out_of_range": False,
        "range_warning": None,
    }

    allowed_unrefrigerated_hours = 1 if hot_environment else 2
    if hours_unrefrigerated is None:
        result["basis"] = "The time the dish spent unrefrigerated is unknown."
        result["recommendation"] = (
            "FoodGuard cannot assess the remaining storage window without that history. "
            "If you are unsure whether it exceeded the safe time out, discard it."
        )
        return result

    if hours_unrefrigerated > allowed_unrefrigerated_hours:
        result.update(
            risk="Critical",
            basis=(
                f"The dish was unrefrigerated for {hours_unrefrigerated:g} hours. "
                f"The reported time exceeds the {allowed_unrefrigerated_hours}-hour "
                f"limit{(' for a hot environment' if hot_environment else '')}."
            ),
            recommendation="Discard the dish. Refrigerating or reheating it now cannot undo the time already spent out.",
            confidence="High",
            storage_guidance=None,
        )
        return result

    if storage_temperature_c <= FREEZER_MAX_C:
        result.update(
            risk="Low",
            basis="The reported storage temperature is at or below -18°C (0°F).",
            recommendation=(
                "Keep the dish continuously frozen. No exact use-by date is estimated; "
                "freezer storage guidance is mainly about quality."
            ),
            confidence="Moderate",
            storage_guidance="Continuously frozen food remains safe indefinitely; quality can decline over time.",
        )
        return result

    if storage_temperature_c <= REFRIGERATOR_MAX_C:
        if hours_since_prepared is None:
            result["basis"] = (
                "The dish is reported refrigerated at or below 4°C, but its preparation time is unknown."
            )
            result["recommendation"] = (
                "FoodGuard cannot calculate how much of the 3–4 day leftover window remains. "
                "Use the preparation date if you can confirm it; if you cannot, do not rely on an estimated expiry."
            )
            return result

        hours_remaining = CONSERVATIVE_GUIDANCE_HOURS - hours_since_prepared
        if hours_since_prepared > LATEST_GUIDANCE_HOURS:
            result.update(
                risk="High",
                basis=(
                    f"The dish has been stored for {hours_since_prepared:g} hours. "
                    "That is beyond the 3–4 day refrigerated leftover guidance."
                ),
                recommendation="Discard the dish.",
                confidence="Moderate",
                storage_guidance="Refrigerated cooked leftovers: 3–4 days at or below 4°C (40°F).",
                hours_remaining=0,
            )
        elif hours_remaining < 0:
            result.update(
                risk="Medium",
                basis=(
                    f"The dish has been stored for {hours_since_prepared:g} hours. "
                    "It is past the early end of the 3–4 day refrigerated leftover guidance."
                ),
                recommendation=(
                    "Use it promptly if it was cooled quickly and kept continuously refrigerated. "
                    "Discard it once it is beyond 4 days from preparation."
                ),
                confidence="Limited",
                storage_guidance="Refrigerated cooked leftovers: 3–4 days at or below 4°C (40°F).",
                hours_remaining=0,
            )
        else:
            result.update(
                risk="Low",
                basis=(
                    f"The dish is reported refrigerated at or below 4°C and was prepared "
                    f"{hours_since_prepared:g} hours ago. General cooked-leftover guidance is 3–4 days; "
                    "the suggested window uses the earlier 3-day point."
                ),
                recommendation=(
                    f"Use it within about {hours_remaining:g} more hours, provided it was cooled promptly "
                    "and stayed refrigerated. This is a guidance window, not a guarantee of safety."
                ),
                confidence="Moderate",
                storage_guidance="Refrigerated cooked leftovers: 3–4 days at or below 4°C (40°F).",
                hours_remaining=hours_remaining,
            )
        return result

    if storage_temperature_c >= 60:
        result.update(
            risk="Limited",
            basis="The reported temperature is at or above 60°C (140°F), the hot-holding threshold.",
            recommendation=(
                "This only applies if the dish has been kept continuously hot at or above 60°C. "
                "FoodGuard cannot verify its earlier handling or internal temperature."
            ),
            confidence="Limited",
            storage_guidance="Keep hot food continuously at or above 60°C (140°F), or cool and refrigerate it promptly.",
        )
        return result

    result.update(
        risk="Medium",
        basis=(
            f"The dish is currently at {storage_temperature_c:g}°C, above the 4°C refrigerator "
            "guideline and below the 60°C hot-holding threshold."
        ),
        recommendation=(
            "Move it to a refrigerator at or below 4°C now if it is still within the "
            f"{allowed_unrefrigerated_hours}-hour time limit. Do not use this as a remaining shelf-life estimate."
        ),
        confidence="Limited",
        storage_guidance="Refrigerated cooked leftovers: 3–4 days at or below 4°C (40°F).",
    )
    return result
