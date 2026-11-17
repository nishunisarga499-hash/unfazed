/**
 * slugify.js – Converts a therapist name into a URL-safe slug.
 * Example: "Dr. Priya Sharma" → "dr-priya-sharma"
 */
const slugify = (name) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')   // remove non-alphanumeric
    .trim()
    .replace(/\s+/g, '-')            // spaces → hyphens
    .replace(/-+/g, '-')             // collapse repeated hyphens
    .slice(0, 50);

/**
 * Ensures the slug is unique in the DB by appending a numeric suffix.
 * @param {string} base - base slug
 * @param {Model} Model - Mongoose model with a `slug` field
 * @param {string|null} excludeId - _id to exclude (for updates)
 */
const uniqueSlug = async (base, Model, excludeId = null) => {
  let slug = base;
  let counter = 1;
  while (true) {
    const query = { slug };
    if (excludeId) query._id = { $ne: excludeId };
    const existing = await Model.findOne(query);
    if (!existing) break;
    slug = `${base}-${counter++}`;
  }
  return slug;
};

module.exports = { slugify, uniqueSlug };
