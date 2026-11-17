/**
 * slugify.js – Converts a name or input string into a clean, URL-safe slug.
 * Example: "Dr. Priya Sharma" -> "dr-priya-sharma"
 */
const slugify = (text) => {
  if (!text) return '';
  return text
    .toString()
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '') // remove non-word chars except space and hyphen
    .replace(/[\s_-]+/g, '-') // collapse whitespace and underscores to a single dash
    .replace(/^-+|-+$/g, '') // trim dashes from ends
    .slice(0, 50);
};

/**
 * Validates whether a slug conforms to URL-safe requirements.
 */
const isValidSlug = (slug) => {
  if (!slug || typeof slug !== 'string') return false;
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) && slug.length >= 3 && slug.length <= 50;
};

/**
 * Ensures the slug is unique in the database by appending a numeric counter if needed.
 */
const generateUniqueSlug = async (baseName, Model, excludeId = null) => {
  let base = slugify(baseName) || 'therapist';
  let candidate = base;
  let counter = 1;

  while (true) {
    const query = { slug: candidate };
    if (excludeId) {
      query._id = { $ne: excludeId };
    }
    const existing = await Model.findOne(query);
    if (!existing) {
      return candidate;
    }
    candidate = `${base}-${counter++}`;
  }
};

module.exports = {
  slugify,
  isValidSlug,
  generateUniqueSlug,
  uniqueSlug: generateUniqueSlug, // Alias
};
