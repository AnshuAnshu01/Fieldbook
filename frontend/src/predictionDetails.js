export const fields = {
  n: {label: "Soil nitrogen level", hint: "Enter the nitrogen reading from your soil test on the same scale as the example.", min: 0},
  p: {label: "Soil phosphorus level", hint: "Enter the phosphorus reading from your soil test on the same scale as the example.", min: 0},
  k: {label: "Soil potassium level", hint: "Enter the potassium reading from your soil test on the same scale as the example.", min: 0},
  temperature: {label: "Air temperature", unit: "degrees Celsius", hint: "Enter the air temperature for the growing conditions you want to assess."},
  humidity: {label: "Relative air humidity", unit: "percent", hint: "Enter how humid the air is, from 0 to 100 percent.", min: 0, max: 100},
  ph: {label: "Soil acidity or alkalinity", hint: "Enter your soil test reading on the scale from 0 to 14. A reading of 7 is neutral.", min: 0, max: 14},
  rainfall: {label: "Rainfall amount", unit: "millimeters", hint: "Enter the rainfall amount for the growing conditions you want to assess.", min: 0},
  crop: {label: "Crop to grow", hint: "Choose the crop you want to estimate a harvest for.", prompt: "Choose a crop"},
  state: {label: "State or region", hint: "Choose the state or region where the crop will be grown.", prompt: "Choose a state or region"},
  district: {label: "District", hint: "Choose your district within the selected state.", prompt: "Choose a district"},
  soil_type: {label: "Soil type", hint: "Automatically populated from your district's historical soil profile.", prompt: "Choose a soil type"},
  season: {label: "Growing season", hint: "Choose the season when the crop will be grown.", prompt: "Choose a growing season"},
  year: {label: "Harvest year", hint: "Enter the four-digit year you want to estimate yield for.", min: 1900, max: 2100, step: 1},
  area: {label: "Cultivated area", unit: "hectares", hint: "Enter the total area used to grow the crop in the selected region. The area must be greater than zero.", min: 0},
  annual_rainfall: {label: "Total rainfall for the year", unit: "millimeters", hint: "Enter the full year's rainfall for the selected region.", min: 0},
  fertilizer: {label: "Total fertilizer used", hint: "Enter the regional total in the same units as the training data. Use the example to see the expected scale.", min: 0},
  pesticide: {label: "Total pesticide used", hint: "Enter the regional total in the same units as the training data. Use the example to see the expected scale.", min: 0}
};

export const fieldGroups = {
  crop: [
    {title: "Soil test readings", keys: ["n", "p", "k", "ph"]},
    {title: "Local weather", keys: ["temperature", "humidity", "rainfall"]}
  ],
  yield: [
    {title: "Crop and location", keys: ["crop", "state", "season", "year"]},
    {title: "Growing conditions", keys: ["area", "annual_rainfall", "fertilizer", "pesticide"]}
  ]
};

export function fieldLabel(key) {
  const field = fields[key];
  if (!field) return key.replaceAll("_", " ");
  return field.unit ? field.label + " (" + field.unit + ")" : field.label;
}

export function formatResult(kind, value) {
  if (kind === "crop") return value.charAt(0).toUpperCase() + value.slice(1);
  return Number(value).toLocaleString(undefined, {maximumSignificantDigits: 6}) + " tonnes per hectare";
}

const STATE_DISPLAY_OVERRIDES = {
  "ANDAMAN & NICOBAR": "Andaman & Nicobar Islands",
  "DADRA & NAGAR HAVE": "Dadra & Nagar Haveli"
};

export function formatStateName(state) {
  if (!state) return "";
  if (STATE_DISPLAY_OVERRIDES[state]) return STATE_DISPLAY_OVERRIDES[state];
  return state
    .toLowerCase()
    .split(" ")
    .map(word => (word === "&" ? "&" : word.charAt(0).toUpperCase() + word.slice(1)))
    .join(" ");
}

export function formatCropName(crop) {
  if (!crop) return "";
  return crop.replace(/&(?=\S)/g, "& ");
}

export const SEASON_DETAILS = {
  Kharif: {period: "Jun – Sep", note: "Monsoon sowing season"},
  Rabi: {period: "Oct – Feb", note: "Post-monsoon / winter sowing season"},
  Summer: {period: "Mar – May", note: "Zaid / pre-monsoon summer season"},
  Autumn: {period: "Regional", note: "Early autumn cropping window (eastern/southern states)"},
  Winter: {period: "Regional", note: "Mid-winter cropping window (eastern/southern states)"},
  "Whole Year": {period: "Jan – Dec", note: "Perennial or year-round cultivation"}
};

export function seasonFromDate(dateStr) {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return "";
  const month = Number(dateStr.split("-")[1]);
  if (month >= 6 && month <= 9) return "Kharif";
  if (month >= 3 && month <= 5) return "Summer";
  return "Rabi";
}

export function todayIsoDate() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

const CROP_CATEGORIES = [
  {category: "Cereal & Millet", match: ["Rice", "Wheat", "Maize", "Bajra", "Jowar", "Barley", "Ragi", "Small millets", "Samai"]},
  {category: "Pulse & Legume", match: ["Arhar/Tur", "Gram", "Urad", "Moong(Green Gram)", "Masoor", "Horse-gram", "Cowpea(Lobia)", "Khesari", "Moth", "Rajmash Kholar", "Guar seed"]},
  {category: "Oilseed", match: ["Groundnut", "Soyabean", "Rapeseed &Mustard", "Sesamum", "Sunflower", "Castor seed", "Linseed", "Niger seed", "Safflower"]},
  {category: "Cash & Fiber", match: ["Sugarcane", "Cotton(lint)", "Jute", "Mesta", "Jute & mesta", "Sannhamp", "Tobacco"]},
  {category: "Vegetable & Tuber", match: ["Potato", "Onion", "Tomato", "Brinjal", "Cabbage", "Carrot", "Sweet potato", "Tapioca", "Turnip"]},
  {category: "Spice & Condiment", match: ["Dry chillies", "Dry ginger", "Ginger", "Turmeric", "Garlic", "Coriander", "Black pepper", "Cardamom", "Cond-spcs other"]},
  {category: "Fruit & Plantation", match: ["Banana", "Mango", "Orange", "Papaya", "Pineapple", "Jack Fruit", "Arcanut (Processed)", "Cashewnut Processed", "Cashewnut Raw"]}
];

export function cropCategoryLabel(crop) {
  for (const entry of CROP_CATEGORIES) {
    if (entry.match.includes(crop)) return entry.category;
  }
  return "Regional Crop";
}
