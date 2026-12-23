#!/usr/bin/env node

/**
 * Volumetric mix proportions for every supported concrete strength (MPa).
 *
 * Each strength maps to the number of volume parts of sand, stone and water
 * used per one volume part of cement (the classic 1 : sand : stone mix).
 * These are nominal proportions intended for estimating ingredient volumes,
 * not a substitute for a laboratory mix design.
 */
const mixProportionsByStrength = {
  8: { sand: 4, stone: 8, water: 0.65 },
  12: { sand: 3, stone: 6, water: 0.65 },
  20: { sand: 1.5, stone: 3, water: 0.6 },
  25: { sand: 1, stone: 2, water: 0.55 },
  35: { sand: 0.5, stone: 1, water: 0.5 },
  40: { sand: 0.25, stone: 0.5, water: 0.45 },
};

/**
 * Every ingredient the program reports, in the order it is displayed.
 */
const ingredientNames = ["cement", "stone", "sand", "water"];

/**
 * Number of decimal places used when printing calculated volumes.
 */
const volumeDecimalPlaces = 3;

/**
 * Checks whether a parsed concrete strength has mix proportions defined.
 *
 * @param {number} strength The strength in megapascals.
 * @returns {boolean} True when the strength is supported.
 */
function isSupportedStrength(strength) {
  return Object.prototype.hasOwnProperty.call(
    mixProportionsByStrength,
    strength,
  );
}

/**
 * Parses and validates the command-line arguments into a mix request.
 *
 * Accepted forms:
 *   concrete-mix <strength> <volume>              final concrete volume
 *   concrete-mix <strength> <ingredient> <volume> volume of one ingredient
 *
 * @param {string[]} rawArguments The arguments passed after the script name.
 * @returns {{ strength: number, referenceIngredient: string | null, volume: number }}
 *   The validated request.
 * @throws {Error} When the arguments do not describe a valid request.
 */
function parseCommandLineArguments(rawArguments) {
  if (rawArguments.length !== 2 && rawArguments.length !== 3) {
    throw new Error("Usage: concrete-mix <strength> [ingredient] <volume>");
  }

  const [strengthText, ...remainingArguments] = rawArguments;

  // The numeric concrete strength supplied by the user.
  const strength = Number(strengthText);
  if (!Number.isInteger(strength) || !isSupportedStrength(strength)) {
    throw new Error(
      `Unsupported strength "${strengthText}". ` +
        `Use one of: ${Object.keys(mixProportionsByStrength).join(", ")}.`,
    );
  }

  // True when the user named the ingredient whose volume they supplied.
  const hasReferenceIngredient = remainingArguments.length === 2;

  // The optional ingredient whose volume defines the scale of the mix.
  const referenceIngredient = hasReferenceIngredient
    ? remainingArguments[0].toLowerCase()
    : null;

  // The raw volume argument, taken from the correct position.
  const volumeText = hasReferenceIngredient
    ? remainingArguments[1]
    : remainingArguments[0];

  if (
    referenceIngredient !== null &&
    !ingredientNames.includes(referenceIngredient)
  ) {
    throw new Error(
      `Unknown ingredient "${referenceIngredient}". ` +
        `Use one of: ${ingredientNames.join(", ")}.`,
    );
  }

  // The requested volume in cubic metres (or any consistent input unit).
  const volume = Number(volumeText);
  if (!Number.isFinite(volume) || volume <= 0) {
    throw new Error(
      `Volume must be a positive number, received "${volumeText}".`,
    );
  }

  return { strength, referenceIngredient, volume };
}

/**
 * Builds the volume parts of every ingredient for a given concrete strength.
 *
 * @param {number} strength The strength in megapascals.
 * @returns {Record<string, number>} Volume parts keyed by ingredient name.
 */
function getMixParts(strength) {
  // The stored nominal proportions for the requested strength.
  const proportions = mixProportionsByStrength[strength];

  return {
    cement: 1,
    stone: proportions.stone,
    sand: proportions.sand,
    water: proportions.water,
  };
}

/**
 * Calculates the ingredient volumes and total concrete volume for a request.
 *
 * @param {{ strength: number, referenceIngredient: string | null, volume: number }} request
 *   The validated mix request.
 * @returns {{ ingredientVolumes: Record<string, number>, totalVolume: number }}
 *   The calculated volumes.
 */
function calculateMixVolumes(request) {
  // Volume parts for each ingredient in a unit-sized batch.
  const mixParts = getMixParts(request.strength);

  // Total number of volume parts in the mix.
  const totalParts = ingredientNames.reduce(
    (sum, ingredientName) => sum + mixParts[ingredientName],
    0,
  );

  // The number of parts that the supplied volume represents.
  const referenceParts =
    request.referenceIngredient === null
      ? totalParts
      : mixParts[request.referenceIngredient];

  // Multiplier converting mix parts into the user's volume unit.
  const scaleFactor = request.volume / referenceParts;

  // Calculated volume for every ingredient.
  const ingredientVolumes = {};
  for (const ingredientName of ingredientNames) {
    ingredientVolumes[ingredientName] = mixParts[ingredientName] * scaleFactor;
  }

  return {
    ingredientVolumes,
    totalVolume: totalParts * scaleFactor,
  };
}

/**
 * Formats a calculated volume for display.
 *
 * @param {number} volume The volume to format.
 * @returns {string} The volume rounded to a fixed number of decimals.
 */
function formatVolume(volume) {
  return volume.toFixed(volumeDecimalPlaces);
}

/**
 * Produces the console report describing a calculated concrete mix.
 *
 * @param {{ strength: number }} request The validated mix request.
 * @param {{ ingredientVolumes: Record<string, number>, totalVolume: number }} result
 *   The calculated volumes.
 * @returns {string} The formatted report.
 */
function formatMixReport(request, result) {
  // Report lines, starting with the strength heading.
  const reportLines = [`Concrete mix for ${request.strength} MPa`];

  for (const ingredientName of ingredientNames) {
    reportLines.push(
      `  ${ingredientName}: ${formatVolume(result.ingredientVolumes[ingredientName])}`,
    );
  }

  reportLines.push(`  total: ${formatVolume(result.totalVolume)}`);
  return reportLines.join("\n");
}

/**
 * Runs the concrete-mix command: parses arguments, calculates the mix and
 * prints the resulting volumes.
 */
function main() {
  try {
    // The validated request built from the process arguments.
    const request = parseCommandLineArguments(process.argv.slice(2));

    // The ingredient and total volumes produced by the request.
    const result = calculateMixVolumes(request);

    console.log(formatMixReport(request, result));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}

main();
