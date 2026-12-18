"""Where shops can be listed for now: Ahmedabad and its AUDA suburbs (spec 005 FR-006)."""

# Gota / Chandkheda (north) to Vatva / Narol (south), Bopal / Shela (west) to Naroda / Vastral (east).
AHMEDABAD = {"min_lat": 22.90, "max_lat": 23.17, "min_lng": 72.45, "max_lng": 72.72}

SERVICE_AREA_MESSAGE = "ShopNear is open only in Ahmedabad for now. Put the pin on your shop in Ahmedabad."


def in_service_area(latitude: float, longitude: float) -> bool:
    box = AHMEDABAD
    return box["min_lat"] <= latitude <= box["max_lat"] and box["min_lng"] <= longitude <= box["max_lng"]
