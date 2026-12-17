"""Demo data for the whole of Ahmedabad (spec 005 US4): areas, generated shops and catalog items.

Everything here is invented: shop names, owners, phone numbers (98200xxxxx test range) and prices.
The neighbourhood names and their rough centre points are real, so the map feels local.
Generation uses a fixed random seed, so every run produces the same data (the seed stays idempotent).
"""

import random
from typing import Any

from app.catalog.categories import BY_SLUG

# Real neighbourhoods with approximate centre points, spread over every part of the city.
AREAS: list[tuple[str, float, float]] = [
    # west
    ("Satellite", 23.0300, 72.5150), ("Vastrapur", 23.0395, 72.5290), ("Bodakdev", 23.0405, 72.5085),
    ("Thaltej", 23.0505, 72.5010), ("Prahlad Nagar", 23.0125, 72.5060), ("Jodhpur", 23.0170, 72.5240),
    ("Bopal", 23.0330, 72.4650), ("South Bopal", 23.0185, 72.4700), ("Shela", 23.0035, 72.4625),
    ("Science City", 23.0780, 72.4960), ("Sola", 23.0690, 72.5200), ("Makarba", 22.9960, 72.5010),
    ("Juhapura", 22.9930, 72.5240), ("Shilaj", 23.0560, 72.4790),
    # central
    ("Navrangpura", 23.0370, 72.5550), ("Paldi", 23.0110, 72.5620), ("Ambawadi", 23.0220, 72.5490),
    ("Ellisbridge", 23.0230, 72.5650), ("Usmanpura", 23.0450, 72.5700), ("Naranpura", 23.0560, 72.5560),
    ("Memnagar", 23.0520, 72.5370), ("Vasna", 22.9990, 72.5490), ("Ashram Road", 23.0360, 72.5720),
    # north
    ("Gota", 23.1020, 72.5410), ("Chandkheda", 23.1100, 72.5850), ("Motera", 23.0940, 72.5960),
    ("Sabarmati", 23.0780, 72.5880), ("Ranip", 23.0800, 72.5660), ("Ghatlodia", 23.0710, 72.5410),
    ("Chandlodia", 23.0810, 72.5460),
    # east and old city
    ("Shahibaug", 23.0560, 72.5960), ("Kalupur", 23.0280, 72.6000), ("Bapunagar", 23.0370, 72.6290),
    ("Naroda", 23.0750, 72.6640), ("Nikol", 23.0430, 72.6680), ("Odhav", 23.0270, 72.6600),
    ("Vastral", 23.0010, 72.6650),
    # south
    ("Maninagar", 22.9960, 72.6030), ("Khokhra", 22.9990, 72.6170), ("Isanpur", 22.9770, 72.6000),
    ("Vatva", 22.9570, 72.6250), ("Narol", 22.9660, 72.5860),
]

# ---------- catalog pools: (name, price_type, price, description, [(row title, details), ...]) ----------

Item = tuple[str, str, float | None, str | None, list[tuple[str, str]]]

POOLS: dict[str, list[Item]] = {
    # Food & Restaurants
    "thali": [
        ("Unlimited Gujarati thali", "fixed", 320, "Dal, kadhi, 3 sabzi, rotli, rice, farsan and sweet.",
         [("Serves", "1 person"), ("Veg / Non-veg", "Pure veg"), ("Available", "Lunch and dinner")]),
        ("Kathiyawadi thali", "fixed", 280, "Sev tameta, ringan no olo, bajra rotla, chaas.",
         [("Serves", "1 person"), ("Spice level", "Medium to hot")]),
        ("Mini thali", "fixed", 180, None, [("Serves", "1 person"), ("Available", "Lunch only")]),
        ("Dal dhokli", "fixed", 140, "Home-style, with ghee and jaggery.", [("Serves", "1 person")]),
        ("Masala chaas", "fixed", 30, None, [("Size", "300 ml")]),
        ("Family pack (4 thalis)", "fixed", 1150, "Four full thalis, packed for home.", [("Serves", "4 people")]),
        ("Today's special sabzi", "from", 120, "Changes every day. Ask at the counter.", [("Available", "Till stock lasts")]),
    ],
    "sweets": [
        ("Kaju katli", "fixed", 1100, "Made in pure ghee.", [("Weight", "1 kg"), ("Shelf life", "10 days")]),
        ("Mohanthal", "fixed", 640, None, [("Weight", "1 kg")]),
        ("Khaman", "fixed", 220, "Soft, fresh every morning.", [("Weight", "1 kg"), ("Comes with", "Green chutney")]),
        ("Fafda with jalebi", "fixed", 160, "Sunday morning favourite.", [("Weight", "250 g fafda + 100 g jalebi")]),
        ("Khakhra (5 flavours)", "fixed", 90, None, [("Pack", "200 g"), ("Flavours", "Methi, jeera, masala, plain, bajra")]),
        ("Gift box of assorted sweets", "from", 450, "Custom boxes for weddings and festivals.",
         [("Sizes", "500 g, 1 kg, 2 kg"), ("Order ahead", "1 day")]),
        ("Undhiyu (winter special)", "fixed", 380, None, [("Weight", "1 kg"), ("Available", "December to February")]),
    ],
    "bakery": [
        ("Eggless chocolate truffle cake", "fixed", 650, None, [("Weight", "500 g"), ("Veg / Non-veg", "Eggless")]),
        ("Custom birthday cake", "from", 900, "Photo and theme cakes.", [("Weight", "1 kg and above"), ("Order ahead", "2 days")]),
        ("Nankhatai", "fixed", 280, None, [("Weight", "500 g")]),
        ("Jeera butter biscuits", "fixed", 180, None, [("Weight", "400 g")]),
        ("Veg puff", "fixed", 30, None, [("Available", "Fresh at 11 AM and 5 PM")]),
        ("Brownie box", "fixed", 360, None, [("Pieces", "6"), ("Veg / Non-veg", "Eggless")]),
        ("Whole wheat bread", "fixed", 55, None, [("Weight", "400 g")]),
    ],
    "cafe": [
        ("Masala chai", "fixed", 25, None, [("Size", "Cutting / full")]),
        ("Cold coffee", "fixed", 120, None, [("Size", "350 ml")]),
        ("Vada pav", "fixed", 35, None, [("Spice level", "Medium")]),
        ("Cheese maggi", "fixed", 90, None, [("Serves", "1 person")]),
        ("Pav bhaji", "fixed", 140, "Butter pav bhaji with onion and lemon.", [("Serves", "1 person")]),
        ("Margherita pizza", "from", 199, None, [("Sizes", "Regular, medium, large")]),
        ("Paneer tikka sandwich", "fixed", 130, None, [("Veg / Non-veg", "Veg")]),
    ],
    # Fashion & Footwear
    "ethnic": [
        ("Cotton kurti", "from", 449, "Hand-block and printed designs.", [("Size", "S, M, L, XL, XXL"), ("Material", "Cotton")]),
        ("Chaniya choli", "from", 1499, "Navratri collection with mirror work.", [("Size", "Free size, adjustable"), ("Colour", "Red, green, blue, multi")]),
        ("Silk saree", "from", 2499, None, [("Material", "Art silk / pure silk"), ("Comes with", "Unstitched blouse piece")]),
        ("Men's kurta pyjama set", "fixed", 1299, None, [("Size", "38, 40, 42, 44"), ("Colour", "White, cream, maroon")]),
        ("Dupatta", "fixed", 299, None, [("Material", "Chiffon"), ("Length", "2.25 m")]),
        ("Custom tailoring", "from", 350, "Blouse and kurta stitching.", [("Ready in", "5-7 days")]),
    ],
    "footwear": [
        ("Running shoes", "fixed", 1999, "Light mesh upper, cushioned sole.", [("Size", "6, 7, 8, 9, 10, 11"), ("Colour", "Black, grey, blue"), ("For", "Men")]),
        ("Women's sandals", "fixed", 799, None, [("Size", "4, 5, 6, 7, 8"), ("Colour", "Tan, black")]),
        ("Kids' school shoes", "fixed", 649, None, [("Size", "10C to 5"), ("Colour", "Black")]),
        ("Leather formal shoes", "fixed", 2499, None, [("Size", "6 to 11"), ("Material", "Genuine leather")]),
        ("Kolhapuri chappals", "fixed", 599, None, [("Size", "5 to 10"), ("Material", "Leather")]),
        ("Flip-flops", "fixed", 249, None, [("Size", "6 to 11")]),
        ("Sneakers", "from", 1499, None, [("Size", "6 to 11"), ("Brand", "House brand and imported")]),
    ],
    "menswear": [
        ("Cotton shirt", "fixed", 699, None, [("Size", "38, 40, 42, 44"), ("Colour", "White, blue, checks")]),
        ("Slim-fit jeans", "fixed", 1199, None, [("Size", "28 to 38"), ("Colour", "Dark blue, black")]),
        ("Round-neck T-shirt", "fixed", 349, None, [("Size", "S to XXL"), ("Material", "100% cotton")]),
        ("Formal trousers", "fixed", 999, None, [("Size", "30 to 40")]),
        ("Winter jacket", "from", 1799, None, [("Size", "M, L, XL")]),
        ("Kids' party wear", "from", 899, None, [("Size", "2-3 years to 12-13 years")]),
    ],
    "accessories": [
        ("Ladies' handbag", "from", 899, None, [("Colour", "Black, tan, maroon"), ("Material", "Vegan leather")]),
        ("Imitation jewellery set", "from", 499, "Necklace with earrings.", [("Finish", "Oxidised, gold-plated, kundan")]),
        ("Bangles (set of 12)", "fixed", 199, None, [("Size", "2.4, 2.6, 2.8")]),
        ("Backpack", "fixed", 1099, None, [("Capacity", "30 L"), ("Colour", "Black, navy")]),
        ("Men's wallet", "fixed", 549, None, [("Material", "Leather")]),
        ("Sunglasses", "fixed", 699, None, [("For", "Men and women"), ("Protection", "UV400")]),
    ],
    # Salon & Beauty
    "salon": [
        ("Men's haircut", "fixed", 200, None, [("Duration", "30 min"), ("Includes", "Wash and styling")]),
        ("Women's haircut", "from", 450, None, [("Duration", "45 min"), ("Includes", "Wash and blow-dry")]),
        ("Hair colour", "from", 1200, None, [("Duration", "90 min"), ("Brand", "Ammonia-free")]),
        ("Fruit facial", "fixed", 800, None, [("Duration", "60 min"), ("For", "All skin types")]),
        ("Beard trim and styling", "fixed", 150, None, [("Duration", "20 min")]),
        ("Manicure and pedicure", "fixed", 999, None, [("Duration", "75 min")]),
        ("Keratin treatment", "from", 3500, None, [("Duration", "3 hours"), ("Lasts", "3-4 months")]),
    ],
    "bridal": [
        ("Bridal makeup", "on_request", None, "HD and airbrush looks. Trial available.",
         [("Includes", "Makeup, hair styling, draping"), ("Book ahead", "2-4 weeks")]),
        ("Engagement makeup", "from", 6500, None, [("Duration", "2 hours")]),
        ("Party makeup", "from", 2500, None, [("Duration", "75 min")]),
        ("Bridal mehendi", "from", 5100, "Full hands and feet.", [("Duration", "4-5 hours"), ("Book ahead", "1 week")]),
        ("Guest mehendi", "fixed", 500, None, [("For", "Both hands, one side")]),
        ("Saree draping", "fixed", 700, None, [("Duration", "30 min")]),
    ],
    "spa": [
        ("Swedish massage", "fixed", 1999, None, [("Duration", "60 min"), ("For", "Men and women")]),
        ("Deep tissue massage", "fixed", 2499, None, [("Duration", "60 min")]),
        ("Head and shoulder massage", "fixed", 699, None, [("Duration", "30 min")]),
        ("Body polishing", "fixed", 2999, None, [("Duration", "75 min")]),
        ("Couple spa", "fixed", 4499, None, [("Duration", "90 min"), ("For", "2 people")]),
        ("Foot reflexology", "fixed", 899, None, [("Duration", "45 min")]),
    ],
    # Car & Bike Service
    "car_service": [
        ("Car general service", "from", 2999, "Engine oil, filters, 40-point check.",
         [("Duration", "4-5 hours"), ("Vehicle", "Hatchback, sedan, SUV"), ("Pick-up", "Free within 5 km")]),
        ("AC service", "from", 1499, None, [("Duration", "2 hours"), ("Includes", "Gas top-up, filter clean")]),
        ("Wheel alignment and balancing", "fixed", 799, None, [("Duration", "45 min")]),
        ("Denting and painting (per panel)", "from", 2500, None, [("Duration", "2-3 days"), ("Warranty", "1 year on paint")]),
        ("Brake pad change", "from", 1200, None, [("Duration", "1 hour")]),
        ("Car battery", "from", 4200, "Top brands, fitted free.", [("Warranty", "2-4 years")]),
    ],
    "bike_service": [
        ("Bike general service", "fixed", 499, None, [("Duration", "2-3 hours"), ("Vehicle", "Up to 200 cc")]),
        ("Scooter service", "fixed", 449, None, [("Duration", "2 hours")]),
        ("Engine oil change", "from", 350, None, [("Duration", "20 min")]),
        ("Puncture repair (tubeless)", "fixed", 100, None, [("Duration", "15 min")]),
        ("Chain lubrication and adjustment", "fixed", 120, None, [("Duration", "15 min")]),
        ("Bike battery", "from", 1350, None, [("Warranty", "1-2 years")]),
    ],
    "tyres": [
        ("Car tyre", "from", 3200, "All major brands.", [("Sizes", "13 to 18 inch"), ("Includes", "Fitting and balancing")]),
        ("Bike tyre", "from", 1300, None, [("Sizes", "17 and 18 inch")]),
        ("Car battery", "from", 4100, None, [("Warranty", "Up to 4 years"), ("Includes", "Old battery exchange")]),
        ("Nitrogen filling", "fixed", 50, None, [("Per", "Tyre")]),
        ("Puncture repair (car)", "fixed", 150, None, [("Duration", "20 min")]),
    ],
    "car_wash": [
        ("Car foam wash", "fixed", 399, None, [("Duration", "40 min"), ("Includes", "Exterior foam, tyre shine")]),
        ("Interior deep cleaning", "fixed", 1499, None, [("Duration", "3 hours"), ("Includes", "Seats, roof, carpets")]),
        ("Ceramic coating", "from", 14999, None, [("Duration", "2 days"), ("Lasts", "2-3 years")]),
        ("Bike wash", "fixed", 120, None, [("Duration", "20 min")]),
        ("Rubbing and polishing", "fixed", 1299, None, [("Duration", "2 hours")]),
        ("Monthly wash plan", "fixed", 1199, "4 washes a month at your doorstep.", [("Vehicle", "Hatchback and sedan")]),
    ],
    # Health & Fitness
    "gym": [
        ("Monthly membership", "fixed", 1500, None, [("Timings", "6 AM - 10 PM"), ("Includes", "Cardio and weights")]),
        ("Quarterly membership", "fixed", 4000, None, [("Duration", "3 months")]),
        ("Annual membership", "fixed", 12000, None, [("Duration", "12 months"), ("Includes", "Diet plan")]),
        ("Personal training", "from", 6000, None, [("Sessions", "12 per month"), ("Trainer", "Certified")]),
        ("CrossFit batch", "fixed", 2500, None, [("Timings", "7 AM and 7 PM"), ("Sessions", "5 days a week")]),
        ("Body composition check", "fixed", 299, None, [("Duration", "15 min")]),
    ],
    "yoga": [
        ("Morning yoga batch", "fixed", 1200, None, [("Timings", "6:30 - 7:30 AM"), ("Sessions", "Monday to Saturday")]),
        ("Evening yoga batch", "fixed", 1200, None, [("Timings", "6:30 - 7:30 PM")]),
        ("Prenatal yoga", "fixed", 2000, None, [("For", "Expecting mothers"), ("Sessions", "3 a week")]),
        ("Private yoga session", "from", 800, None, [("Duration", "60 min"), ("At", "Studio or home")]),
        ("Meditation workshop", "fixed", 499, None, [("Duration", "2 hours"), ("Every", "Sunday")]),
    ],
    "dance": [
        ("Zumba monthly", "fixed", 1500, None, [("Timings", "7 AM and 6 PM"), ("Sessions", "5 days a week")]),
        ("Bollywood dance class", "fixed", 1800, None, [("For", "Ages 8 and up"), ("Sessions", "3 a week")]),
        ("Garba workshop", "fixed", 999, "Learn 2-taali, 3-taali and dodhiyu before Navratri.", [("Duration", "10 days")]),
        ("Aerobics batch", "fixed", 1300, None, [("Timings", "8 AM")]),
        ("Wedding choreography", "on_request", None, None, [("For", "Sangeet and family performances")]),
    ],
    "sports": [
        ("Cricket coaching", "fixed", 2500, None, [("For", "Ages 7-18"), ("Timings", "6:30 - 9 AM")]),
        ("Swimming lessons", "fixed", 2200, None, [("Duration", "1 month"), ("For", "Kids and adults")]),
        ("Badminton court booking", "fixed", 400, None, [("Duration", "1 hour"), ("Courts", "4 wooden courts")]),
        ("Football coaching", "fixed", 2000, None, [("For", "Ages 6-16")]),
        ("Skating classes", "fixed", 1500, None, [("For", "Ages 4-14")]),
        ("Box cricket turf", "from", 1200, None, [("Duration", "1 hour"), ("Players", "Up to 16")]),
    ],
}

# ---------- generated shops: (name, category slug, pool, description) ----------

GENERATED: list[tuple[str, str, str, str]] = [
    # Food & Restaurants (12)
    ("Swad Sagar Thali", "food-restaurants", "thali", "Unlimited Gujarati thali in a family dining hall."),
    ("Rotlo Rasoi", "food-restaurants", "thali", "Kathiyawadi food cooked on a wood fire."),
    ("Ghar Jevu Bhojan", "food-restaurants", "thali", "Simple home-style meals and tiffins."),
    ("Mithas Mandir Sweets", "food-restaurants", "sweets", "Pure ghee sweets, farsan and festival boxes."),
    ("Khaman Khazana", "food-restaurants", "sweets", "Khaman, dhokla and fresh farsan every morning."),
    ("Chhappan Bhog Farsan", "food-restaurants", "sweets", "Farsan, khakhra and seasonal sweets."),
    ("Oven Story Bakers", "food-restaurants", "bakery", "Eggless cakes, cookies and fresh bread."),
    ("Crumbs & Co. Bakery", "food-restaurants", "bakery", "Custom cakes and evening snacks."),
    ("Butter Bun Bakehouse", "food-restaurants", "bakery", "Puffs, buns and biscuits baked twice a day."),
    ("Kitli Corner", "food-restaurants", "cafe", "Chai, maggi and quick bites for students."),
    ("Late Night Pav House", "food-restaurants", "cafe", "Pav bhaji, vada pav and sandwiches till late."),
    ("Rang Rasoi Café", "food-restaurants", "cafe", "Pizzas, sandwiches and cold coffee."),
    # Fashion & Footwear (10)
    ("Leheriya Ethnic Wear", "fashion-footwear", "ethnic", "Kurtis, sarees and Navratri wear."),
    ("Chaniya Choli Gali", "fashion-footwear", "ethnic", "Garba outfits and custom tailoring."),
    ("Pagla Footwear Hub", "fashion-footwear", "footwear", "Shoes and sandals for the whole family."),
    ("Toe Tap Shoes", "fashion-footwear", "footwear", "Sports, school and formal shoes."),
    ("Sole Mates Footwear", "fashion-footwear", "footwear", "Sneakers and leather footwear."),
    ("Urban Thread Menswear", "fashion-footwear", "menswear", "Shirts, jeans and winter wear for men."),
    ("Little Steps Kids Store", "fashion-footwear", "menswear", "Kids' and teens' clothes and party wear."),
    ("Jhumka Junction", "fashion-footwear", "accessories", "Imitation jewellery, bangles and bags."),
    ("Bag Bazaar Amdavad", "fashion-footwear", "accessories", "Handbags, backpacks and wallets."),
    ("Saree Sutra", "fashion-footwear", "ethnic", "Silk and cotton sarees for every occasion."),
    # Salon & Beauty (15)
    ("Mirror Mirror Unisex Salon", "salon-beauty", "salon", "Haircuts, colour and skin care."),
    ("Scissors & Shine", "salon-beauty", "salon", "Quick grooming for men and women."),
    ("The Hair Lounge", "salon-beauty", "salon", "Hair spa, keratin and smoothening."),
    ("Gentleman's Grooming Studio", "salon-beauty", "salon", "Haircuts, beard styling and facials for men."),
    ("Kesh Kala Salon", "salon-beauty", "salon", "Family salon with friendly prices."),
    ("Dulhan Bridal Studio", "salon-beauty", "bridal", "Bridal and party makeup, mehendi and draping."),
    ("Mehendi Rang Studio", "salon-beauty", "bridal", "Bridal and Arabic mehendi artists."),
    ("Shringar Makeup Studio", "salon-beauty", "bridal", "HD and airbrush makeup for weddings."),
    ("Glam Up Beauty Parlour", "salon-beauty", "salon", "Waxing, facials, threading and makeup."),
    ("Saanj Day Spa", "salon-beauty", "spa", "Massages and body care in a calm space."),
    ("Tulsi Ayur Spa", "salon-beauty", "spa", "Ayurvedic massages and therapies."),
    ("Relax Point Spa", "salon-beauty", "spa", "Foot reflexology and quick massages."),
    ("Nail Nook", "salon-beauty", "salon", "Manicure, pedicure and nail art."),
    ("Roop Rang Salon", "salon-beauty", "bridal", "Bridal packages and pre-wedding care."),
    ("Style Station Salon", "salon-beauty", "salon", "Trendy cuts and hair colour."),
    # Car & Bike Service (15)
    ("Speedwell Car Care", "car-bike-service", "car_service", "Car servicing, AC repair and denting."),
    ("Torque Auto Works", "car-bike-service", "car_service", "Multi-brand car service with pick-up."),
    ("Highway Motors Garage", "car-bike-service", "car_service", "Servicing, brakes and suspension."),
    ("Gear Up Bike Point", "car-bike-service", "bike_service", "Bike and scooter servicing."),
    ("Two Wheeler Doctor", "car-bike-service", "bike_service", "Quick repairs and oil changes."),
    ("Kick Start Service Centre", "car-bike-service", "bike_service", "All bikes, all brands."),
    ("Chakra Tyres & Batteries", "car-bike-service", "tyres", "Tyres, batteries and alignment."),
    ("Grip Tyre House", "car-bike-service", "tyres", "Car and bike tyres with free fitting."),
    ("Volt Battery Centre", "car-bike-service", "tyres", "Batteries and tyres with doorstep fitting."),
    ("Sparkle Car Spa", "car-bike-service", "car_wash", "Foam wash, interior cleaning and coating."),
    ("Shine Bright Detailing", "car-bike-service", "car_wash", "Ceramic coating and polishing."),
    ("Foam Wash Express", "car-bike-service", "car_wash", "Quick washes for cars and bikes."),
    ("Puncture Point 24x7", "car-bike-service", "bike_service", "Puncture repair any time, day or night."),
    ("Auto Clinic Garage", "car-bike-service", "car_service", "Engine and electrical repairs."),
    ("Wheels & Deals Car Care", "car-bike-service", "car_wash", "Car washing and detailing plans."),
    # Health & Fitness (15)
    ("Iron Temple Gym", "health-fitness", "gym", "Strength training and personal coaching."),
    ("FitZone Fitness Club", "health-fitness", "gym", "Cardio, weights and group classes."),
    ("Muscle Factory Gym", "health-fitness", "gym", "Bodybuilding and CrossFit."),
    ("Pulse Fitness Studio", "health-fitness", "gym", "Small-batch training with trainers."),
    ("Prana Yoga Shala", "health-fitness", "yoga", "Hatha and power yoga for all ages."),
    ("Shanti Yoga Kendra", "health-fitness", "yoga", "Morning and evening yoga, meditation."),
    ("Surya Namaskar Studio", "health-fitness", "yoga", "Yoga, prenatal and private sessions."),
    ("Zumba Zone Amdavad", "health-fitness", "dance", "Zumba and aerobics batches."),
    ("Groove Dance Academy", "health-fitness", "dance", "Bollywood, garba and wedding choreography."),
    ("Taal Garba Classes", "health-fitness", "dance", "Garba and dandiya coaching before Navratri."),
    ("Champions Sports Academy", "health-fitness", "sports", "Cricket, football and skating coaching."),
    ("Splash Swim Academy", "health-fitness", "sports", "Swimming lessons for kids and adults."),
    ("Smash Badminton Arena", "health-fitness", "sports", "Wooden courts and coaching."),
    ("Turf Town Box Cricket", "health-fitness", "sports", "Box cricket turf by the hour."),
    ("Core Strength Gym", "health-fitness", "gym", "Functional training and weight loss plans."),
]

FIRST = ["Amit", "Bhavesh", "Chirag", "Dhruv", "Ekta", "Falguni", "Gaurav", "Hetal", "Jignesh", "Komal",
         "Mitesh", "Nirali", "Parth", "Riddhi", "Sagar", "Tejal", "Urvi", "Vivek", "Yogesh", "Zeel"]
LAST = ["Patel", "Shah", "Desai", "Joshi", "Bhatt", "Trivedi", "Parmar", "Solanki", "Mehta", "Rathod",
        "Vyas", "Chauhan", "Panchal", "Thakkar", "Prajapati"]
HOURS = {
    "food-restaurants": ["11:00 AM - 11:00 PM", "7:00 AM - 10:00 PM", "11:30 AM - 3:30 PM, 7:00 PM - 11:00 PM"],
    "fashion-footwear": ["10:30 AM - 9:30 PM", "11:00 AM - 9:00 PM, closed Tuesday", "10:00 AM - 10:00 PM"],
    "salon-beauty": ["10:00 AM - 8:30 PM, closed Monday", "9:30 AM - 9:00 PM", "11:00 AM - 8:00 PM"],
    "car-bike-service": ["9:00 AM - 7:30 PM, closed Sunday", "8:30 AM - 8:00 PM", "Open 24 hours"],
    "health-fitness": ["5:30 AM - 10:30 PM", "6:00 AM - 9:00 AM, 5:00 PM - 9:00 PM", "6:00 AM - 10:00 PM"],
}
STREETS = ["Main Road", "Char Rasta", "Cross Road", "Society Road", "Station Road", "Ring Road"]
PLACES = ["Shop", "Unit", "G-", "Block"]

# The pool a hand-written demo shop in scripts/seed.py takes its catalog from.
HAND_WRITTEN_POOL = {
    "StepUp Footwear": "footwear", "Threads & Co.": "ethnic", "Speedline Car Care": "car_service",
    "Glam Corner": "accessories", "Kapda Bazaar Menswear": "menswear", "Rang Kurti House": "ethnic",
    "Chai Adda Café": "cafe", "Slice Street Pizzeria": "cafe", "Thali Ghar": "thali",
    "Level Up Fitness Club": "gym", "Glow Studio Salon": "salon", "Rooftop Nine": "cafe",
    "Shopping Square Maninagar": "menswear",
}


def _offers_for(category_slug: str, rng: random.Random) -> list[dict[str, Any]]:
    """1-3 offers from the category's offer ideas; mostly live, some scheduled or ended."""
    ideas = list(BY_SLUG[category_slug].offer_ideas)
    rng.shuffle(ideas)
    windows = [(-3, 12), (-1, 20), (4, 25), (-40, -20)]  # live, live, scheduled, ended
    count = rng.choice([1, 2, 2, 3])
    out = []
    for n, idea in enumerate(ideas[:count]):
        start, end = windows[n] if n < 2 else rng.choice(windows[2:])
        start += rng.randint(-2, 0)
        end += rng.randint(0, 6)
        out.append({"type": idea.offer_type, "details": dict(idea.details), "title": idea.title,
                    "start": start, "end": end, "terms": None, "badge": None, "description": None})
    return out


def catalog_for(pool: str, rng: random.Random) -> list[dict[str, Any]]:
    """4-7 items from a pool with small price changes (kept ending in 9 or 0 like real price tags)."""
    items = POOLS[pool]
    picked = rng.sample(items, k=min(len(items), rng.randint(4, 7)))
    out = []
    for name, price_type, price, description, rows in picked:
        if price is not None and price >= 100:
            price = max(99, round(price * rng.uniform(0.85, 1.15) / 10) * 10 - (1 if rng.random() < 0.5 else 0))
        out.append({"name": name, "price_type": price_type, "price": price, "description": description,
                    "details": [{"title": t, "details": d} for t, d in rows]})
    return out


def generated_shopkeepers(first_number: int) -> list[dict[str, Any]]:
    """Shopkeeper + shop dicts in the same shape as SHOPKEEPERS in scripts/seed.py."""
    rng = random.Random(2026)
    areas = AREAS[:]
    rng.shuffle(areas)
    out = []
    for i, (name, category, pool, description) in enumerate(GENERATED):
        number = first_number + i
        area, lat, lng = areas[i % len(areas)]
        # Spread shops in the same area up to ~600 m apart.
        lat += rng.uniform(-0.0055, 0.0055)
        lng += rng.uniform(-0.0055, 0.0055)
        owner = f"{rng.choice(FIRST)} {rng.choice(LAST)}"
        handle = "".join(c for c in name.lower() if c.isalnum())[:24] + ".demo"
        address = (f"{rng.choice(PLACES)}{rng.randint(1, 40)}, {rng.choice(['Shivam', 'Shreeji', 'Sahjanand', 'Gokul', 'Akshar', 'Shivalik', 'Maruti'])} "
                   f"Complex, {area} {rng.choice(STREETS)}, Ahmedabad")
        out.append({
            "key": f"shopkeeper{number}", "name": owner, "phone": f"98200{number:05d}",
            "shop": {
                "name": name, "category": category, "area": area, "address": address,
                "lat": round(lat, 6), "lng": round(lng, 6), "hours": rng.choice(HOURS[category]),
                "instagram": handle, "description": description,
            },
            "offers": _offers_for(category, rng),
            "reels": [],
            "catalog": catalog_for(pool, rng),
        })
    return out
