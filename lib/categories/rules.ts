// The category settings (T12). To change what the app suggests, edit this file
// and run the tests in tests/categories.test.ts.

/** Every category, in the order people see them (decided Dec 28, 2026). */
export const CATEGORIES = [
  "Groceries",
  "Eating out",
  "Rent",
  "Utilities",
  "Phone",
  "Transport",
  "Subscriptions",
  "Shopping",
  "Health",
  "Fun",
  "Income",
  "Other",
] as const;

export type Category = (typeof CATEGORIES)[number];

/**
 * Words that point to a category. The first line that matches wins, so put
 * narrower words above wider ones ("gym membership" before "membership").
 * Words match whole words only, so "bus" doesn't match "business". A word also
 * matches with an "s" on the end. Write them in small letters, with no accents.
 */
export const CATEGORY_WORDS: readonly { category: Category; words: readonly string[] }[] = [
  { category: "Income", words: ["paycheck", "salary", "wages", "payroll", "tax refund"] },
  { category: "Transport", words: ["gas station", "car payment", "car insurance"] },
  { category: "Health", words: ["gym", "health insurance"] },
  {
    category: "Groceries",
    words: ["grocery", "groceries", "supermarket", "market", "produce", "bakery"],
  },
  {
    category: "Eating out",
    words: [
      "restaurant", "cafe", "coffee", "pizza", "burger", "taco", "sushi", "diner", "deli",
      "takeout", "lunch", "dinner", "breakfast", "brunch", "bar", "grill", "ice cream",
    ],
  },
  { category: "Rent", words: ["rent", "apartment", "landlord", "mortgage"] },
  { category: "Phone", words: ["phone", "mobile", "cell", "wireless"] },
  {
    category: "Utilities",
    words: ["electric", "electricity", "power", "water", "gas", "internet", "wifi", "sewer", "trash"],
  },
  {
    category: "Transport",
    words: [
      "metro", "bus", "train", "subway", "taxi", "uber", "lyft", "parking", "fuel", "toll", "car",
      "bike", "flight",
    ],
  },
  {
    category: "Subscriptions",
    words: ["subscription", "membership", "streaming", "streamflix", "netflix", "spotify", "cloud storage"],
  },
  {
    category: "Health",
    words: [
      "pharmacy", "medicine", "prescription", "doctor", "dentist", "therapy", "therapist", "clinic",
      "hospital", "vitamin",
    ],
  },
  {
    category: "Fun",
    words: ["movie", "cinema", "concert", "game", "museum", "ticket", "hobby", "party", "bowling"],
  },
  {
    category: "Shopping",
    words: ["clothes", "clothing", "shoe", "amazon", "target", "gift", "furniture", "store", "shop", "mall"],
  },
];
