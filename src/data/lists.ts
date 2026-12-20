// Controlled lists. Keep these in step with the Shops, Sections and Types
// tabs in the Google Sheet (the Apps Script setup() function creates them
// from the same values).

/** Nationwide UK chains only. */
export const SHOPS = [
  'Aldi',
  'Amazon UK',
  'Asda',
  'B&M',
  'Boots',
  'Co-op',
  'Costco',
  'Farmfoods',
  'Holland & Barrett',
  'Home Bargains',
  'Iceland',
  'Lidl',
  'M&S Food',
  'Morrisons',
  'Ocado',
  "Sainsbury's",
  'Superdrug',
  'Tesco',
  'The Food Warehouse',
  'Waitrose',
  'Other',
] as const

/** Generic sections, shared by every shop (department and aisle in one). */
export const SECTIONS = [
  'Bakery & Bread',
  'Biscuits, Cakes & Cereal Bars',
  'Breakfast Cereals',
  'Chilled & Dairy',
  'Condiments, Sauces & Dressings',
  'Confectionery & Sweets',
  'Cooking Oils, Baking & Flour',
  'Crisps, Nuts & Savoury Snacks',
  'Drinks, Tea, Coffee & Alcohol',
  'Free From',
  'Fresh Meat, Fish, Fruit & Veg',
  'Frozen Food',
  'Household & Cleaning',
  'Pantry, Tins, Pasta, Rice & Spreads',
  'Pet Food & Care',
  'Toiletries, Skincare & Cosmetics',
  'World Foods',
] as const

/** Product types, with the sections they usually sit in. */
export const TYPES: Record<string, string[]> = {
  'Baking Ingredients': ['Cooking Oils, Baking & Flour'],
  'Biscuits & Cookies': ['Biscuits, Cakes & Cereal Bars'],
  'Bread, Rolls & Wraps': ['Bakery & Bread'],
  'Breakfast Cereal & Granola': ['Breakfast Cereals', 'Pantry, Tins, Pasta, Rice & Spreads'],
  'Butter & Yoghurt': ['Chilled & Dairy'],
  'Cakes & Pastries': ['Bakery & Bread', 'Biscuits, Cakes & Cereal Bars'],
  'Cereal Bars & Flapjacks': ['Biscuits, Cakes & Cereal Bars', 'Breakfast Cereals'],
  'Cheese & Dairy Alternatives': ['Chilled & Dairy'],
  Chocolate: ['Confectionery & Sweets'],
  'Chocolate & Nut Spreads': ['Pantry, Tins, Pasta, Rice & Spreads'],
  'Cooking Oil': ['Cooking Oils, Baking & Flour'],
  Crisps: ['Crisps, Nuts & Savoury Snacks'],
  'Dairy Milk & Plant Milk': ['Chilled & Dairy', 'Drinks, Tea, Coffee & Alcohol'],
  Deodorant: ['Toiletries, Skincare & Cosmetics'],
  'Dessert Mixes & Puddings': ['Cooking Oils, Baking & Flour', 'Chilled & Dairy'],
  'Dog & Cat Food / Treats': ['Pet Food & Care'],
  'Frozen Meals': ['Frozen Food'],
  'Ice Cream & Lollies': ['Frozen Food'],
  'Icing & Frosting': ['Cooking Oils, Baking & Flour'],
  'Jam, Marmalade & Honey': ['Pantry, Tins, Pasta, Rice & Spreads'],
  'Ketchup, Mayo & Dressings': ['Condiments, Sauces & Dressings'],
  'Laundry Detergent & Fabric Softener': ['Household & Cleaning'],
  'Lip Balm & Hand Cream': ['Toiletries, Skincare & Cosmetics'],
  'Margarine & Spreadable Butter': ['Chilled & Dairy'],
  'Nuts & Seeds': ['Crisps, Nuts & Savoury Snacks'],
  'Pasta, Rice & Noodles': ['Pantry, Tins, Pasta, Rice & Spreads'],
  'Peanut Butter': ['Pantry, Tins, Pasta, Rice & Spreads'],
  Popcorn: ['Crisps, Nuts & Savoury Snacks'],
  'Ready Meals & Pies': ['Chilled & Dairy', 'Frozen Food'],
  'Savoury Crackers & Rice Cakes': ['Crisps, Nuts & Savoury Snacks'],
  'Sauces & Gravy': ['Condiments, Sauces & Dressings'],
  'Shampoo & Conditioner': ['Toiletries, Skincare & Cosmetics'],
  'Soap, Shower Gel & Bath': ['Toiletries, Skincare & Cosmetics'],
  'Soft Drinks & Juice': ['Drinks, Tea, Coffee & Alcohol'],
  Soup: ['Pantry, Tins, Pasta, Rice & Spreads'],
  'Stocks, Herbs & Spices': ['Pantry, Tins, Pasta, Rice & Spreads'],
  'Sweets & Gummies': ['Confectionery & Sweets'],
  'Tea & Coffee': ['Drinks, Tea, Coffee & Alcohol'],
  'Tinned & Jarred Food': ['Pantry, Tins, Pasta, Rice & Spreads'],
  'Toothpaste & Oral Care': ['Toiletries, Skincare & Cosmetics'],
  'Washing-Up Liquid & Household Cleaners': ['Household & Cleaning'],
  'Wine, Beer & Spirits': ['Drinks, Tea, Coffee & Alcohol'],
  Other: [],
}

export const TYPE_NAMES = Object.keys(TYPES)

/** Types to offer once a section is chosen. Sections with no fixed types show all. */
export function typesForSection(section: string): string[] {
  const matched = TYPE_NAMES.filter((t) => TYPES[t].includes(section))
  if (matched.length === 0) return TYPE_NAMES
  return [...matched, 'Other']
}

export const SEASONS = ['Christmas', 'Easter', 'Halloween', "Valentine's Day", 'Summer', 'Other'] as const
