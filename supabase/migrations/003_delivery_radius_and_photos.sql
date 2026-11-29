-- ============================================================================
-- BottomUp Migration 003 — Delivery Radius, Curated Photography & Featured Dishes
-- Non-Destructive Incremental Migration (Preserves 100% of dish_reviews & orders)
-- ============================================================================
BEGIN;

-- 1. Non-Destructive Column Additions
ALTER TABLE public.restaurants
  ADD COLUMN IF NOT EXISTS hero_image_url TEXT
    CHECK (hero_image_url IS NULL OR hero_image_url ~ '^https://' OR hero_image_url ~ '^/[^/]'),
  ADD COLUMN IF NOT EXISTS direct_delivery_radius_km NUMERIC(4,1) NOT NULL DEFAULT 10.0
    CHECK (direct_delivery_radius_km >= 1 AND direct_delivery_radius_km <= 30);

ALTER TABLE public.menu_items
  ADD COLUMN IF NOT EXISTS is_featured BOOLEAN NOT NULL DEFAULT FALSE;

-- 2. Populate All 11 Restaurant Hero Photos & Direct Delivery Radii
UPDATE public.restaurants
SET
  hero_image_url = v.hero_image_url,
  direct_delivery_radius_km = v.direct_delivery_radius_km
FROM (
  VALUES
    ('rest-crown-spice', 'https://images.unsplash.com/photo-1766589152458-2b8ffdaae7f9?auto=format&fit=crop&w=900&q=80', 8.0),
    ('rest-glebe-dhaba', 'https://images.unsplash.com/photo-1718942900361-d01a1ee8d077?auto=format&fit=crop&w=900&q=80', 10.0),
    ('rest-oxford-moderne', 'https://images.unsplash.com/photo-1650490534612-d9ba46776916?auto=format&fit=crop&w=900&q=80', 8.0),
    ('rest-king-tandoor', 'https://images.unsplash.com/photo-1792582427557-14fa39dbe877?auto=format&fit=crop&w=900&q=80', 10.0),
    ('rest-redfern-laneway', 'https://images.unsplash.com/photo-1772381617906-507db21eba68?auto=format&fit=crop&w=900&q=80', 9.0),
    ('rest-albion-bistro', 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=900&q=80', 8.0),
    ('rest-brunswick-charcoal', 'https://images.unsplash.com/photo-1787038728119-a1a7177d49af?auto=format&fit=crop&w=900&q=80', 10.0),
    ('rest-flinders-pavilion', 'https://images.unsplash.com/photo-1766832255363-c9f060ade8b0?auto=format&fit=crop&w=900&q=80', 8.0),
    ('rest-lygon-haveli', 'https://images.unsplash.com/photo-1771574205963-0c1d84ac7354?auto=format&fit=crop&w=900&q=80', 10.0),
    ('rest-chapel-hawker', 'https://images.unsplash.com/photo-1780520824144-e7a436b6c0b3?auto=format&fit=crop&w=900&q=80', 9.0),
    ('rest-swan-corner', 'https://images.unsplash.com/photo-1558210598-89ba75b1724e?auto=format&fit=crop&w=900&q=80', 10.0)
) AS v(id, hero_image_url, direct_delivery_radius_km)
WHERE public.restaurants.id = v.id;

-- 3. Populate All 48 Menu Item Real Dish Photos & Flagship Featured Flags
UPDATE public.menu_items
SET
  image_url = v.image_url,
  is_featured = v.is_featured
FROM (
  VALUES
    ('item-crown-daal', 'https://images.unsplash.com/photo-1788603092417-a01e665e0ab2?auto=format&fit=crop&w=900&q=80', FALSE),
    ('item-crown-butter-chicken', 'https://images.unsplash.com/photo-1603894584373-5ac82b2ae398?auto=format&fit=crop&w=900&q=80', TRUE),
    ('item-crown-naan', 'https://images.unsplash.com/photo-1756821752957-00bfcadc3748?auto=format&fit=crop&w=900&q=80', FALSE),
    ('item-crown-paneer', 'https://images.unsplash.com/photo-1666001120694-3ebe8fd207be?auto=format&fit=crop&w=900&q=80', FALSE),
    ('item-crown-seekh', 'https://images.unsplash.com/photo-1603360946369-dc9bb6258143?auto=format&fit=crop&w=900&q=80', FALSE),
    ('item-glebe-daal', 'https://images.unsplash.com/photo-1789983665266-f1a6ea13b311?auto=format&fit=crop&w=900&q=80', TRUE),
    ('item-glebe-naan', 'https://images.unsplash.com/photo-1794336515860-c3584f85ded7?auto=format&fit=crop&w=900&q=80', FALSE),
    ('item-glebe-butter-chicken', 'https://images.unsplash.com/photo-1705174427925-744646e72117?auto=format&fit=crop&w=900&q=80', FALSE),
    ('item-glebe-chaat', 'https://images.unsplash.com/photo-1788602563638-840d0d1d3ad2?auto=format&fit=crop&w=900&q=80', FALSE),
    ('item-glebe-lassi', 'https://images.unsplash.com/photo-1623065422902-30a2d299bbe4?auto=format&fit=crop&w=900&q=80', FALSE),
    ('item-oxford-daal', 'https://images.unsplash.com/photo-1626500154744-e4b394ffea16?auto=format&fit=crop&w=900&q=80', FALSE),
    ('item-oxford-lamb', 'https://images.unsplash.com/photo-1545247181-516773cae754?auto=format&fit=crop&w=900&q=80', TRUE),
    ('item-oxford-butter-chicken', 'https://images.unsplash.com/photo-1772730064951-89b427965dbc?auto=format&fit=crop&w=900&q=80', FALSE),
    ('item-oxford-okra', 'https://images.unsplash.com/photo-1788621138183-dda1ef14b032?auto=format&fit=crop&w=900&q=80', FALSE),
    ('item-oxford-naan', 'https://images.unsplash.com/photo-1697155406014-04dc649b0953?auto=format&fit=crop&w=900&q=80', FALSE),
    ('item-king-daal', 'https://images.unsplash.com/photo-1697155406121-85aac6236000?auto=format&fit=crop&w=900&q=80', FALSE),
    ('item-king-paneer', 'https://images.unsplash.com/photo-1793093399980-78c115de8377?auto=format&fit=crop&w=900&q=80', FALSE),
    ('item-king-butter-chicken', 'https://images.unsplash.com/photo-1772730064970-a7b2735c93b9?auto=format&fit=crop&w=900&q=80', FALSE),
    ('item-king-naan', 'https://images.unsplash.com/photo-1690915475862-336b65f571a3?auto=format&fit=crop&w=900&q=80', FALSE),
    ('item-king-biryani', 'https://images.unsplash.com/photo-1631515243349-e0cb75fb8d3a?auto=format&fit=crop&w=900&q=80', FALSE),
    ('item-redfern-laksa', 'https://images.unsplash.com/photo-1768703321790-e09a80a46f2c?auto=format&fit=crop&w=900&q=80', TRUE),
    ('item-redfern-parmi', 'https://upload.wikimedia.org/wikipedia/commons/thumb/f/f8/Chicken_Parmigiana%2C_Bar_Apothecary%2C_2026_%2801%29.jpg/960px-Chicken_Parmigiana%2C_Bar_Apothecary%2C_2026_%2801%29.jpg', FALSE),
    ('item-redfern-birria', 'https://images.unsplash.com/photo-1768967145720-1eae9fe6ecb7?auto=format&fit=crop&w=900&q=80', FALSE),
    ('item-redfern-ckt', 'https://images.unsplash.com/photo-1632660373393-c83bf5413d16?auto=format&fit=crop&w=900&q=80', FALSE),
    ('item-albion-parmi', 'https://images.unsplash.com/photo-1632778149955-e80f8ceca2e8?auto=format&fit=crop&w=900&q=80', FALSE),
    ('item-albion-birria', 'https://images.unsplash.com/photo-1585803518902-58a3ef005b51?auto=format&fit=crop&w=900&q=80', FALSE),
    ('item-albion-laksa', 'https://images.unsplash.com/photo-1775986501486-380ea9539e07?auto=format&fit=crop&w=900&q=80', FALSE),
    ('item-albion-fries', 'https://images.unsplash.com/photo-1630384060421-cb20d0e0649d?auto=format&fit=crop&w=900&q=80', FALSE),
    ('item-brunswick-daal', 'https://images.unsplash.com/photo-1789983665266-f1a6ea13b311?auto=format&fit=crop&w=900&q=80', TRUE),
    ('item-brunswick-paneer', 'https://images.unsplash.com/photo-1666001120694-3ebe8fd207be?auto=format&fit=crop&w=900&q=80', FALSE),
    ('item-brunswick-naan', 'https://images.unsplash.com/photo-1794336515860-c3584f85ded7?auto=format&fit=crop&w=900&q=80', FALSE),
    ('item-brunswick-butter-chicken', 'https://images.unsplash.com/photo-1772730064970-a7b2735c93b9?auto=format&fit=crop&w=900&q=80', FALSE),
    ('item-flinders-daal', 'https://images.unsplash.com/photo-1788603092417-a01e665e0ab2?auto=format&fit=crop&w=900&q=80', FALSE),
    ('item-flinders-butter-chicken', 'https://images.unsplash.com/photo-1603894584373-5ac82b2ae398?auto=format&fit=crop&w=900&q=80', TRUE),
    ('item-flinders-naan', 'https://images.unsplash.com/photo-1756821752957-00bfcadc3748?auto=format&fit=crop&w=900&q=80', FALSE),
    ('item-flinders-puri', 'https://images.unsplash.com/photo-1586357507341-3fbe59f2a5d9?auto=format&fit=crop&w=900&q=80', FALSE),
    ('item-lygon-daal', 'https://images.unsplash.com/photo-1697155406121-85aac6236000?auto=format&fit=crop&w=900&q=80', FALSE),
    ('item-lygon-butter-chicken', 'https://images.unsplash.com/photo-1772730064951-89b427965dbc?auto=format&fit=crop&w=900&q=80', FALSE),
    ('item-lygon-naan', 'https://images.unsplash.com/photo-1690915475862-336b65f571a3?auto=format&fit=crop&w=900&q=80', FALSE),
    ('item-lygon-paneer', 'https://images.unsplash.com/photo-1567188040759-fb8a883dc6d8?auto=format&fit=crop&w=900&q=80', FALSE),
    ('item-chapel-birria', 'https://images.unsplash.com/photo-1622268350703-5e3d3101b46f?auto=format&fit=crop&w=900&q=80', TRUE),
    ('item-chapel-laksa', 'https://images.unsplash.com/photo-1632057153803-dece2e78310f?auto=format&fit=crop&w=900&q=80', FALSE),
    ('item-chapel-ckt', 'https://images.unsplash.com/photo-1606143704995-52426a8a32c6?auto=format&fit=crop&w=900&q=80', FALSE),
    ('item-chapel-corn', 'https://images.unsplash.com/photo-1768716574889-e9af8e7f7ae8?auto=format&fit=crop&w=900&q=80', FALSE),
    ('item-swan-parmi', 'https://images.unsplash.com/photo-1792522819893-94b4ee433414?auto=format&fit=crop&w=900&q=80', TRUE),
    ('item-swan-laksa', 'https://images.unsplash.com/photo-1632057153728-9ee20b615f8d?auto=format&fit=crop&w=900&q=80', FALSE),
    ('item-swan-birria', 'https://images.unsplash.com/photo-1606350383072-4b031d6bd834?auto=format&fit=crop&w=900&q=80', FALSE),
    ('item-swan-chips', 'https://images.unsplash.com/photo-1686150777785-8ba8c775211f?auto=format&fit=crop&w=900&q=80', FALSE)
) AS v(id, image_url, is_featured)
WHERE public.menu_items.id = v.id;

CREATE INDEX IF NOT EXISTS idx_menu_items_featured
  ON public.menu_items(is_featured)
  WHERE is_featured = TRUE;

COMMIT;
