-- Honda Freed in the Atoll fleet is the 5-seat version (it was imported as 7 seats and showed up in the 7-seat/family group).
UPDATE "VehicleModel" SET seats = 5 WHERE slug = 'honda-freed' AND seats <> 5;
