'use strict';

/**
 * Nominal volumetric mix proportions for every supported concrete strength
 * (MPa), matching the table used by the Node.js concrete-mix program.
 * Each strength gives volume parts of sand, stone and water per one part of
 * cement; the full batch is therefore one part of cement plus these parts.
 */
const mixProportionsByStrength = {
  8:  { sand: 4,    stone: 8,   water: 0.65 },
  12: { sand: 3,    stone: 6,   water: 0.65 },
  20: { sand: 1.5,  stone: 3,   water: 0.60 },
  25: { sand: 1,    stone: 2,   water: 0.55 },
  35: { sand: 0.5,  stone: 1,   water: 0.50 },
  40: { sand: 0.25, stone: 0.5, water: 0.45 },
};

/**
 * The volume multiplier applied to loose ingredients before compaction.
 * A value of 1.5 means the ingredient volumes total 1.5 times the finished
 * wet concrete volume, reflecting how loosely batched dry ingredients
 * collapse into a smaller volume once mixed with water.
 */
const ingredientBulkFactor = 1.5;

/**
 * Ingredient identifiers in the order they are shown in the volumes grid.
 */
const ingredientNames = ['cement', 'stone', 'sand', 'water'];

/**
 * Number of decimal places used when displaying volumes.
 */
const volumeDecimalPlaces = 3;

/**
 * Strength selected when the page first opens.
 */
const initialStrength = 20;

/**
 * Finished concrete volume selected when the page first opens.
 */
const initialTotalVolume = 1000;

/**
 * Live state for the calculator UI, including the active strength, the
 * calculated volumes, and which grid cell is selected or being edited.
 */
const calculatorState = {
  strength: initialStrength,
  totalVolume: initialTotalVolume,
  volumes: { cement: 0, stone: 0, sand: 0, water: 0, total: initialTotalVolume },
  selectedCell: null,
  editingCell: null,
  previousCellValue: 0,
};

/**
 * DOM references used by the calculator.
 */
const volumesGrid = document.querySelector('.volumes-grid');
const strengthLine = document.querySelector('.strength-line');
const statusMessage = document.getElementById('status');
const bulkFactorLabel = document.getElementById('bulk-factor');

/**
 * Rounds a volume for display, without trailing floating point noise.
 *
 * @param {number} volume Volume to display.
 * @returns {string} Volume formatted to a fixed number of decimal places.
 */
function formatVolume(volume) {
  return volume.toFixed(volumeDecimalPlaces);
}

/**
 * Checks whether a displayed cell value is a usable positive volume.
 *
 * @param {string} text Raw text entered into a cell.
 * @returns {boolean} True when the text parses to a positive finite number.
 */
function isValidVolumeText(text) {
  const parsedVolume = Number(text.trim());
  return text.trim() !== '' && Number.isFinite(parsedVolume) && parsedVolume > 0;
}

/**
 * Returns the volume parts of every ingredient for a concrete strength.
 *
 * @param {number} strength Concrete strength in MPa.
 * @returns {Record<string, number>} Volume parts keyed by ingredient name.
 */
function getMixParts(strength) {
  const proportions = mixProportionsByStrength[strength];

  return {
    cement: 1,
    stone: proportions.stone,
    sand: proportions.sand,
    water: proportions.water,
  };
}

/**
 * Sums the volume parts of all ingredients in a mix.
 *
 * @param {Record<string, number>} mixParts Volume parts by ingredient name.
 * @returns {number} Total number of volume parts.
 */
function getTotalParts(mixParts) {
  return ingredientNames.reduce(
    (sum, ingredientName) => sum + mixParts[ingredientName],
    0
  );
}

/**
 * Calculates all ingredient volumes from a finished concrete volume.
 *
 * @param {number} strength Concrete strength in MPa.
 * @param {number} totalVolume Finished wet concrete volume.
 * @returns {{ cement: number, stone: number, sand: number, water: number, total: number }}
 *   Calculated volumes including the finished total.
 */
function calculateVolumesFromTotal(strength, totalVolume) {
  const mixParts = getMixParts(strength);
  const totalParts = getTotalParts(mixParts);

  // Volume represented by one part of the mix after the bulk factor is applied.
  const volumePerPart = (totalVolume * ingredientBulkFactor) / totalParts;

  const calculatedVolumes = { total: totalVolume };
  for (const ingredientName of ingredientNames) {
    calculatedVolumes[ingredientName] = mixParts[ingredientName] * volumePerPart;
  }

  return calculatedVolumes;
}

/**
 * Calculates all mixture volumes from the volume of one ingredient. The
 * whole mix scales proportionally so the chosen ingredient matches exactly.
 *
 * @param {number} strength Concrete strength in MPa.
 * @param {string} ingredientName Ingredient whose volume is supplied.
 * @param {number} ingredientVolume Requested volume for that ingredient.
 * @returns {{ cement: number, stone: number, sand: number, water: number, total: number }}
 *   Calculated volumes including the finished total.
 */
function calculateVolumesFromIngredient(strength, ingredientName, ingredientVolume) {
  const mixParts = getMixParts(strength);
  const totalParts = getTotalParts(mixParts);

  // Volume of one mix part implied by the supplied ingredient volume.
  const volumePerPart = ingredientVolume / mixParts[ingredientName];

  // Loose ingredient volumes total bulkFactor times the finished volume.
  const totalVolume = (totalParts * volumePerPart) / ingredientBulkFactor;

  const calculatedVolumes = { total: totalVolume };
  for (const name of ingredientNames) {
    calculatedVolumes[name] = mixParts[name] * volumePerPart;
  }

  return calculatedVolumes;
}

/**
 * Displays a short status message below the calculator.
 *
 * @param {string} message Text to show.
 * @param {boolean} [isError=false] Whether the message reports an error.
 */
function showStatus(message, isError = false) {
  statusMessage.textContent = message;
  statusMessage.classList.toggle('error', isError);
}

/**
 * Returns the table cell that displays a named volume.
 *
 * @param {string} cellName Ingredient name, or "total".
 * @returns {HTMLTableCellElement | null} The matching cell, if present.
 */
function findVolumeCell(cellName) {
  return volumesGrid.querySelector(`td[data-cell="${cellName}"]`);
}

/**
 * Writes every calculated volume into the volumes grid.
 */
function renderVolumes() {
  for (const cellName of [...ingredientNames, 'total']) {
    const cell = findVolumeCell(cellName);
    if (cell !== null) {
      cell.textContent = formatVolume(calculatorState.volumes[cellName]);
    }
  }
}

/**
 * Highlights the strength button matching the active strength.
 */
function renderStrengthLine() {
  for (const strengthButton of strengthLine.querySelectorAll('.strength-option')) {
    const isActive = Number(strengthButton.dataset.strength) === calculatorState.strength;
    strengthButton.classList.toggle('active', isActive);
    strengthButton.setAttribute('aria-pressed', String(isActive));
  }
}

/**
 * Stores newly calculated volumes and refreshes the grid.
 *
 * @param {{ cement: number, stone: number, sand: number, water: number, total: number }} volumes
 *   Newly calculated volumes.
 */
function applyVolumes(volumes) {
  calculatorState.volumes = volumes;
  calculatorState.totalVolume = volumes.total;
  renderVolumes();
}

/**
 * Recalculates the grid for a newly chosen concrete strength, preserving the
 * current finished concrete volume.
 *
 * @param {number} strength Strength in MPa to activate.
 */
function selectStrength(strength) {
  calculatorState.strength = strength;
  applyVolumes(calculateVolumesFromTotal(strength, calculatorState.totalVolume));
  renderStrengthLine();
  showStatus(`Strength set to ${strength} MPa.`);
}

/**
 * Marks one volume cell as selected and moves keyboard focus to it.
 *
 * @param {HTMLTableCellElement} cell Cell to select.
 */
function selectCell(cell) {
  if (calculatorState.selectedCell !== null) {
    calculatorState.selectedCell.classList.remove('selected');
  }

  calculatorState.selectedCell = cell;
  cell.classList.add('selected');
  cell.focus();
}

/**
 * Removes the editor input from the cell currently being edited.
 */
function finishEditing() {
  const editingCell = calculatorState.editingCell;
  if (editingCell === null) {
    return;
  }

  calculatorState.editingCell = null;
  editingCell.textContent = formatVolume(calculatorState.previousCellValue);
}

/**
 * Opens an in-cell editor for a volume cell when F2 is pressed.
 *
 * @param {HTMLTableCellElement} cell Selected cell to edit.
 */
function startEditing(cell) {
  if (calculatorState.editingCell !== null) {
    return;
  }

  const cellName = cell.dataset.cell;
  calculatorState.editingCell = cell;
  calculatorState.previousCellValue = calculatorState.volumes[cellName];

  const editor = document.createElement('input');
  editor.type = 'text';
  editor.inputMode = 'decimal';
  editor.className = 'cell-editor';
  editor.value = formatVolume(calculatorState.volumes[cellName]);
  editor.setAttribute('aria-label', `Edit ${cellName} volume`);

  cell.textContent = '';
  cell.appendChild(editor);
  editor.focus();
  editor.select();

  editor.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      commitEdit();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      cancelEdit();
    }
  });

  editor.addEventListener('blur', () => {
    if (calculatorState.editingCell === cell) {
      cancelEdit();
    }
  });
}

/**
 * Applies the value typed into the active editor, recalculating the mix when
 * the value is valid. Invalid input keeps the editor open with a message.
 */
function commitEdit() {
  const editingCell = calculatorState.editingCell;
  if (editingCell === null) {
    return;
  }

  const editor = editingCell.querySelector('.cell-editor');
  if (editor === null) {
    return;
  }

  const enteredText = editor.value;
  const cellName = editingCell.dataset.cell;

  if (!isValidVolumeText(enteredText)) {
    showStatus('Enter a positive number.', true);
    editor.focus();
    editor.select();
    return;
  }

  const enteredVolume = Number(enteredText);

  // The recalculated mix after applying the entered volume.
  const recalculatedVolumes = cellName === 'total'
    ? calculateVolumesFromTotal(calculatorState.strength, enteredVolume)
    : calculateVolumesFromIngredient(calculatorState.strength, cellName, enteredVolume);

  calculatorState.editingCell = null;
  applyVolumes(recalculatedVolumes);
  selectCell(editingCell);
  showStatus(`Updated ${cellName} volume.`);
}

/**
 * Abandons the active edit and restores the value the cell held before F2.
 */
function cancelEdit() {
  const editingCell = calculatorState.editingCell;
  if (editingCell === null) {
    return;
  }

  finishEditing();
  selectCell(editingCell);
  showStatus('Edit cancelled.');
}

/**
 * Handles keyboard shortcuts for the selected grid cell.
 *
 * @param {KeyboardEvent} event Keyboard event from the document.
 */
function handleDocumentKeydown(event) {
  if (calculatorState.editingCell !== null) {
    return;
  }

  if (event.key === 'F2' && calculatorState.selectedCell !== null) {
    event.preventDefault();
    startEditing(calculatorState.selectedCell);
  }
}

/**
 * Handles clicks on volume cells: selects the cell, and edits only start via
 * F2. Clicking another cell while editing cancels that edit first.
 *
 * @param {MouseEvent} event Click event from the volumes grid.
 */
function handleGridClick(event) {
  if (event.target.closest('.cell-editor') !== null) {
    return;
  }

  const clickedCell = event.target.closest('td[data-cell]');
  if (clickedCell === null) {
    return;
  }

  if (calculatorState.editingCell !== null && calculatorState.editingCell !== clickedCell) {
    cancelEdit();
  }

  selectCell(clickedCell);
}

/**
 * Handles clicks on strength buttons in the strength line.
 *
 * @param {MouseEvent} event Click event from the strength line.
 */
function handleStrengthClick(event) {
  const strengthButton = event.target.closest('button[data-strength]');
  if (strengthButton === null) {
    return;
  }

  selectStrength(Number(strengthButton.dataset.strength));
}

/**
 * Initializes the page with the default strength and volume, wires up the
 * event handlers, and renders the initial state.
 */
function initializeCalculator() {
  bulkFactorLabel.textContent = ingredientBulkFactor.toFixed(2);
  applyVolumes(calculateVolumesFromTotal(calculatorState.strength, calculatorState.totalVolume));
  renderStrengthLine();

  volumesGrid.addEventListener('click', handleGridClick);
  strengthLine.addEventListener('click', handleStrengthClick);
  document.addEventListener('keydown', handleDocumentKeydown);

  showStatus('Ready. Select a volume cell and press F2 to edit it.');
}

initializeCalculator();
