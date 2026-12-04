from datetime import date
import time

from backend.app.services.availability import check_availability

_AVAILABILITY_CACHE: dict[tuple[str, str], tuple[float, list[dict]]] = {}
_CACHE_TTL_SECONDS = 30.0


def availability_tool(
    start_date: str,
    end_date: str,
    requested_quantity: int = 1,
    category: str | None = None,
    model: str | None = None,
):
    date_key = (start_date, end_date)
    now = time.monotonic()

    cached = _AVAILABILITY_CACHE.get(date_key)
    if cached and (now - cached[0]) < _CACHE_TTL_SECONDS:
        all_cars = cached[1]
    else:
        results = check_availability(
            start_date=date.fromisoformat(start_date),
            end_date=date.fromisoformat(end_date),
            requested_quantity=1,
            category=None,
            model=None,
        )
        all_cars = [
            {
                "car_id": result["car"].id,
                "brand": result["car"].brand,
                "model": result["car"].model,
                "category": result["car"].category,
                "daily_rate": str(result["car"].daily_rate),
                "available_quantity": result["available_quantity"],
                "seats": result["car"].seats,
                "transmission": result["car"].transmission,
            }
            for result in results
        ]
        _AVAILABILITY_CACHE[date_key] = (now, all_cars)

    filtered = [
        car for car in all_cars
        if car["available_quantity"] >= requested_quantity
        and (not category or car["category"].lower() == category.lower())
        and (
            not model
            or model.lower() in f"{car['brand']} {car['model']}".lower()
        )
    ]

    return filtered
