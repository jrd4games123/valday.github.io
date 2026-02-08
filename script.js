// ============================================
// CONFIGURATION
// ============================================

/**
 * HOW TO CUSTOMIZE:
 * 
 * 1. REVEAL MESSAGE:
 *    Change the 'message' property below to your custom text.
 *    Supports Unicode characters and emojis.
 * 
 * 2. DIFFICULTY SETTINGS:
 *    Adjust cellsToRemove values for each difficulty level.
 *    Easy: 30-40, Medium: 40-50, Hard: 50-60
 * 
 * 3. REVEAL MODE:
 *    - 'full': Show entire message when puzzle is solved
 *    - 'progressive': Unlock message progressively (future feature)
 * 
 * 4. VISUAL THEME:
 *    Modify CSS custom properties in styles.css :root section
 * 
 * HOW TO RUN:
 *    - Open index.html in a modern browser
 *    - Or serve via local static server (e.g., python -m http.server)
 */

const CONFIG = {
    message: "🎉 Congratulations! You've unlocked the secret message: Keep pushing boundaries and solving puzzles! 🧩",
    revealMode: 'full', // 'full' or 'progressive'
    difficulty: {
        easy: { cellsToRemove: 35, label: 'Easy' },
        medium: { cellsToRemove: 45, label: 'Medium' },
        hard: { cellsToRemove: 55, label: 'Hard' }
    },
    maxMistakes: 3,
    enableTimer: true,
    enableLocalStorage: true
};

// ============================================
// GAME STATE
// ============================================

const gameState = {
    board: Array(81).fill(0),          // Current board state
    solution: Array(81).fill(0),       // Complete solution
    given: Array(81).fill(false),      // Which cells are given
    selected: null,                    // Currently selected cell
    pencilMode: false,                 // Pencil mark mode active
    pencilMarks: Array(81).fill(null).map(() => new Set()), // Pencil marks per cell
    history: [],                       // Undo history
    redoStack: [],                     // Redo stack
    mistakes: 0,                       // Number of mistakes
    difficulty: 'medium',              // Current difficulty
    timer: 0,                          // Elapsed seconds
    timerInterval: null,               // Timer interval ID
    isComplete: false                  // Puzzle completed
};

// ============================================
// SUDOKU GENERATION & SOLVING
// ============================================

/**
 * Sudoku Generator using backtracking algorithm
 * Generates a complete valid Sudoku board
 */
class SudokuGenerator {
    constructor(seed = null) {
        this.seed = seed || Date.now();
        this.random = this.seededRandom(this.seed);
    }

    // Seeded random number generator for reproducibility
    seededRandom(seed) {
        return function() {
            seed = (seed * 9301 + 49297) % 233280;
            return seed / 233280;
        };
    }

    // Generate a complete valid Sudoku board
    generate() {
        const board = Array(81).fill(0);
        this.fillBoard(board);
        return board;
    }

    // Fill board using backtracking
    fillBoard(board, index = 0) {
        if (index === 81) return true;

        const numbers = [1, 2, 3, 4, 5, 6, 7, 8, 9];
        this.shuffle(numbers);

        for (const num of numbers) {
            if (this.isValid(board, index, num)) {
                board[index] = num;
                if (this.fillBoard(board, index + 1)) {
                    return true;
                }
                board[index] = 0;
            }
        }

        return false;
    }

    // Check if placing num at index is valid
    isValid(board, index, num) {
        const row = Math.floor(index / 9);
        const col = index % 9;

        // Check row
        for (let c = 0; c < 9; c++) {
            if (board[row * 9 + c] === num) return false;
        }

        // Check column
        for (let r = 0; r < 9; r++) {
            if (board[r * 9 + col] === num) return false;
        }

        // Check 3x3 box
        const boxRow = Math.floor(row / 3) * 3;
        const boxCol = Math.floor(col / 3) * 3;
        for (let r = boxRow; r < boxRow + 3; r++) {
            for (let c = boxCol; c < boxCol + 3; c++) {
                if (board[r * 9 + c] === num) return false;
            }
        }

        return true;
    }

    // Shuffle array (Fisher-Yates)
    shuffle(array) {
        for (let i = array.length - 1; i > 0; i--) {
            const j = Math.floor(this.random() * (i + 1));
            [array[i], array[j]] = [array[j], array[i]];
        }
    }

    // Remove cells to create puzzle with unique solution
    createPuzzle(board, cellsToRemove) {
        const puzzle = [...board];
        const indices = Array.from({ length: 81 }, (_, i) => i);
        this.shuffle(indices);

        let removed = 0;
        for (const index of indices) {
            if (removed >= cellsToRemove) break;

            const backup = puzzle[index];
            puzzle[index] = 0;

            // Check if puzzle still has unique solution
            const solver = new SudokuSolver();
            if (solver.hasUniqueSolution([...puzzle])) {
                removed++;
            } else {
                puzzle[index] = backup;
            }
        }

        return puzzle;
    }
}

/**
 * Sudoku Solver using backtracking
 * Also validates if solution is unique
 */
class SudokuSolver {
    solve(board) {
        return this.solveHelper(board, 0);
    }

    solveHelper(board, index) {
        if (index === 81) return true;

        if (board[index] !== 0) {
            return this.solveHelper(board, index + 1);
        }

        for (let num = 1; num <= 9; num++) {
            if (this.isValid(board, index, num)) {
                board[index] = num;
                if (this.solveHelper(board, index + 1)) {
                    return true;
                }
                board[index] = 0;
            }
        }

        return false;
    }

    isValid(board, index, num) {
        const row = Math.floor(index / 9);
        const col = index % 9;

        // Check row
        for (let c = 0; c < 9; c++) {
            if (board[row * 9 + c] === num) return false;
        }

        // Check column
        for (let r = 0; r < 9; r++) {
            if (board[r * 9 + col] === num) return false;
        }

        // Check 3x3 box
        const boxRow = Math.floor(row / 3) * 3;
        const boxCol = Math.floor(col / 3) * 3;
        for (let r = boxRow; r < boxRow + 3; r++) {
            for (let c = boxCol; c < boxCol + 3; c++) {
                if (board[r * 9 + c] === num) return false;
            }
        }

        return true;
    }

    // Check if puzzle has unique solution
    hasUniqueSolution(board) {
        let solutionCount = 0;
        this.countSolutions(board, 0, () => {
            solutionCount++;
            return solutionCount > 1; // Stop if more than one solution found
        });
        return solutionCount === 1;
    }

    countSolutions(board, index, callback) {
        if (index === 81) {
            return callback();
        }

        if (board[index] !== 0) {
            return this.countSolutions(board, index + 1, callback);
        }

        for (let num = 1; num <= 9; num++) {
            if (this.isValid(board, index, num)) {
                board[index] = num;
                if (this.countSolutions(board, index + 1, callback)) {
                    board[index] = 0;
                    return true;
                }
                board[index] = 0;
            }
        }

        return false;
    }
}

// ============================================
// GAME LOGIC
// ============================================

/**
 * Initialize a new game
 */
function initGame(difficulty = 'medium') {
    // Generate new puzzle
    const generator = new SudokuGenerator();
    const solution = generator.generate();
    const puzzle = generator.createPuzzle(
        [...solution],
        CONFIG.difficulty[difficulty].cellsToRemove
    );

    // Reset game state
    gameState.board = [...puzzle];
    gameState.solution = [...solution];
    gameState.given = puzzle.map(cell => cell !== 0);
    gameState.selected = null;
    gameState.pencilMode = false;
    gameState.pencilMarks = Array(81).fill(null).map(() => new Set());
    gameState.history = [];
    gameState.redoStack = [];
    gameState.mistakes = 0;
    gameState.difficulty = difficulty;
    gameState.timer = 0;
    gameState.isComplete = false;

    // Start timer
    if (gameState.timerInterval) {
        clearInterval(gameState.timerInterval);
    }
    if (CONFIG.enableTimer) {
        gameState.timerInterval = setInterval(() => {
            gameState.timer++;
            updateTimer();
        }, 1000);
    }

    // Render board
    renderBoard();
    updateMistakes();
    updateTimer();
    saveGame();
}

/**
 * Handle cell selection
 */
function selectCell(index) {
    if (gameState.given[index] || gameState.isComplete) return;

    gameState.selected = index;
    renderBoard();
}

/**
 * Place number in selected cell
 */
function placeNumber(num) {
    if (gameState.selected === null || gameState.given[gameState.selected]) return;

    const index = gameState.selected;

    // Save state for undo
    saveState();

    if (gameState.pencilMode) {
        // Toggle pencil mark
        if (gameState.pencilMarks[index].has(num)) {
            gameState.pencilMarks[index].delete(num);
        } else {
            gameState.pencilMarks[index].add(num);
        }
    } else {
        // Place number
        gameState.board[index] = num;
        gameState.pencilMarks[index].clear();

        // Check if correct
        if (num !== gameState.solution[index]) {
            gameState.mistakes++;
            updateMistakes();
            
            if (gameState.mistakes >= CONFIG.maxMistakes) {
                setTimeout(() => {
                    alert('Too many mistakes! Starting new game...');
                    initGame(gameState.difficulty);
                }, 300);
                return;
            }
        }

        // Check if puzzle is complete
        checkCompletion();
    }

    renderBoard();
    saveGame();
}

/**
 * Erase selected cell
 */
function eraseCell() {
    if (gameState.selected === null || gameState.given[gameState.selected]) return;

    saveState();
    
    const index = gameState.selected;
    gameState.board[index] = 0;
    gameState.pencilMarks[index].clear();

    renderBoard();
    saveGame();
}

/**
 * Toggle pencil mode
 */
function togglePencilMode() {
    gameState.pencilMode = !gameState.pencilMode;
    document.getElementById('pencil-btn').classList.toggle('active', gameState.pencilMode);
}

/**
 * Provide hint
 */
function provideHint() {
    if (gameState.selected === null || gameState.given[gameState.selected]) {
        // Find first empty cell
        for (let i = 0; i < 81; i++) {
            if (!gameState.given[i] && gameState.board[i] === 0) {
                selectCell(i);
                break;
            }
        }
    }

    if (gameState.selected !== null) {
        saveState();
        const index = gameState.selected;
        gameState.board[index] = gameState.solution[index];
        gameState.pencilMarks[index].clear();
        checkCompletion();
        renderBoard();
        saveGame();
    }
}

/**
 * Undo last move
 */
function undo() {
    if (gameState.history.length === 0) return;

    const state = gameState.history.pop();
    gameState.redoStack.push({
        board: [...gameState.board],
        pencilMarks: gameState.pencilMarks.map(set => new Set(set)),
        mistakes: gameState.mistakes
    });

    gameState.board = state.board;
    gameState.pencilMarks = state.pencilMarks;
    gameState.mistakes = state.mistakes;

    updateMistakes();
    renderBoard();
    saveGame();
}

/**
 * Save current state for undo
 */
function saveState() {
    gameState.history.push({
        board: [...gameState.board],
        pencilMarks: gameState.pencilMarks.map(set => new Set(set)),
        mistakes: gameState.mistakes
    });
    gameState.redoStack = [];
}

/**
 * Check if puzzle is complete
 */
function checkCompletion() {
    const isComplete = gameState.board.every((cell, i) => cell === gameState.solution[i]);
    
    if (isComplete) {
        gameState.isComplete = true;
        clearInterval(gameState.timerInterval);
        setTimeout(() => showMessage(), 500);
    }
}

/**
 * Reset current puzzle
 */
function resetPuzzle() {
    if (!confirm('Reset puzzle to initial state?')) return;

    saveState();
    
    for (let i = 0; i < 81; i++) {
        if (!gameState.given[i]) {
            gameState.board[i] = 0;
            gameState.pencilMarks[i].clear();
        }
    }

    gameState.mistakes = 0;
    gameState.timer = 0;
    
    if (gameState.timerInterval) {
        clearInterval(gameState.timerInterval);
    }
    if (CONFIG.enableTimer) {
        gameState.timerInterval = setInterval(() => {
            gameState.timer++;
            updateTimer();
        }, 1000);
    }

    updateMistakes();
    updateTimer();
    renderBoard();
    saveGame();
}

// ============================================
// RENDERING
// ============================================

/**
 * Render the Sudoku board
 */
function renderBoard() {
    const grid = document.getElementById('sudoku-grid');
    grid.innerHTML = '';

    for (let i = 0; i < 81; i++) {
        const cell = document.createElement('div');
        cell.className = 'cell';
        cell.setAttribute('role', 'gridcell');
        cell.setAttribute('tabindex', gameState.given[i] ? '-1' : '0');
        cell.setAttribute('data-index', i);

        // Add given class
        if (gameState.given[i]) {
            cell.classList.add('given');
        }

        // Add selected class
        if (i === gameState.selected) {
            cell.classList.add('selected');
        }

        // Highlight same row, column, box
        if (gameState.selected !== null) {
            const selectedRow = Math.floor(gameState.selected / 9);
            const selectedCol = gameState.selected % 9;
            const row = Math.floor(i / 9);
            const col = i % 9;

            if (row === selectedRow || col === selectedCol) {
                cell.classList.add('highlight');
            }

            // Same 3x3 box
            const selectedBoxRow = Math.floor(selectedRow / 3);
            const selectedBoxCol = Math.floor(selectedCol / 3);
            const boxRow = Math.floor(row / 3);
            const boxCol = Math.floor(col / 3);

            if (selectedBoxRow === boxRow && selectedBoxCol === boxCol) {
                cell.classList.add('highlight');
            }

            // Highlight same number
            if (gameState.board[i] !== 0 && 
                gameState.board[i] === gameState.board[gameState.selected]) {
                cell.classList.add('same-number');
            }
        }

        // Display number or pencil marks
        if (gameState.board[i] !== 0) {
            cell.textContent = gameState.board[i];
            
            // Check for errors (only for user-entered numbers)
            if (!gameState.given[i] && gameState.board[i] !== gameState.solution[i]) {
                cell.classList.add('error');
            }
        } else if (gameState.pencilMarks[i].size > 0) {
            const marksContainer = document.createElement('div');
            marksContainer.className = 'pencil-marks';
            
            for (let num = 1; num <= 9; num++) {
                const mark = document.createElement('div');
                mark.className = 'pencil-mark';
                if (gameState.pencilMarks[i].has(num)) {
                    mark.textContent = num;
                }
                marksContainer.appendChild(mark);
            }
            
            cell.appendChild(marksContainer);
        }

        // Event listeners
        cell.addEventListener('click', () => selectCell(i));
        cell.addEventListener('keydown', (e) => handleCellKeydown(e, i));

        grid.appendChild(cell);
    }

    // Update number pad completion status
    updateNumberPad();
}

/**
 * Update number pad (show which numbers are complete)
 */
function updateNumberPad() {
    for (let num = 1; num <= 9; num++) {
        const count = gameState.board.filter(cell => cell === num).length;
        const btn = document.querySelector(`.number-btn[data-number="${num}"]`);
        if (btn) {
            btn.classList.toggle('completed', count >= 9);
        }
    }
}

/**
 * Update mistakes display
 */
function updateMistakes() {
    const mistakesEl = document.getElementById('mistakes');
    mistakesEl.textContent = `Mistakes: ${gameState.mistakes}/${CONFIG.maxMistakes}`;
}

/**
 * Update timer display
 */
function updateTimer() {
    const timerEl = document.getElementById('timer');
    const minutes = Math.floor(gameState.timer / 60);
    const seconds = gameState.timer % 60;
    timerEl.textContent = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

// ============================================
// MESSAGE REVEAL
// ============================================

/**
 * Show completion message with custom reveal
 */
function showMessage() {
    const overlay = document.getElementById('message-overlay');
    const messageEl = document.getElementById('revealed-message');
    const timeEl = document.getElementById('completion-time');

    // Set completion time
    const minutes = Math.floor(gameState.timer / 60);
    const seconds = gameState.timer % 60;
    timeEl.textContent = `Completed in ${minutes}m ${seconds}s`;

    // Reveal message based on mode
    if (CONFIG.revealMode === 'full') {
        messageEl.textContent = CONFIG.message;
    }

    // Create confetti
    createConfetti();

    // Show overlay with animation
    overlay.classList.add('visible');
}

/**
 * Create confetti animation
 */
function createConfetti() {
    const container = document.getElementById('confetti');
    container.innerHTML = '';

    const colors = ['#007aff', '#34c759', '#ff3b30', '#ff9500', '#af52de'];

    for (let i = 0; i < 50; i++) {
        const piece = document.createElement('div');
        piece.className = 'confetti-piece';
        piece.style.left = `${Math.random() * 100}%`;
        piece.style.backgroundColor = colors[Math.floor(Math.random() * colors.length)];
        piece.style.animationDelay = `${Math.random() * 0.5}s`;
        container.appendChild(piece);
    }
}

/**
 * Close message and start new game
 */
function closeMessage() {
    const overlay = document.getElementById('message-overlay');
    overlay.classList.remove('visible');
    setTimeout(() => initGame(gameState.difficulty), 300);
}

// ============================================
// INPUT HANDLING
// ============================================

/**
 * Handle keyboard input on cells
 */
function handleCellKeydown(e, index) {
    e.preventDefault();

    // Arrow keys
    const row = Math.floor(index / 9);
    const col = index % 9;

    switch (e.key) {
        case 'ArrowUp':
            if (row > 0) selectCell((row - 1) * 9 + col);
            break;
        case 'ArrowDown':
            if (row < 8) selectCell((row + 1) * 9 + col);
            break;
        case 'ArrowLeft':
            if (col > 0) selectCell(row * 9 + col - 1);
            break;
        case 'ArrowRight':
            if (col < 8) selectCell(row * 9 + col + 1);
            break;
        case 'Backspace':
        case 'Delete':
            eraseCell();
            break;
        default:
            // Number keys
            if (e.key >= '1' && e.key <= '9') {
                placeNumber(parseInt(e.key));
            }
    }
}

/**
 * Handle global keyboard shortcuts
 */
function handleGlobalKeydown(e) {
    // Prevent shortcuts when typing in input
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

    if (e.ctrlKey || e.metaKey) {
        switch (e.key) {
            case 'z':
                e.preventDefault();
                undo();
                break;
        }
    }

    // P for pencil mode
    if (e.key === 'p' || e.key === 'P') {
        e.preventDefault();
        togglePencilMode();
    }

    // H for hint
    if (e.key === 'h' || e.key === 'H') {
        e.preventDefault();
        provideHint();
    }
}

// ============================================
// LOCAL STORAGE
// ============================================

/**
 * Save game to localStorage
 */
function saveGame() {
    if (!CONFIG.enableLocalStorage) return;

    const saveData = {
        board: gameState.board,
        solution: gameState.solution,
        given: gameState.given,
        pencilMarks: gameState.pencilMarks.map(set => Array.from(set)),
        mistakes: gameState.mistakes,
        difficulty: gameState.difficulty,
        timer: gameState.timer,
        timestamp: Date.now()
    };

    localStorage.setItem('sudoku-save', JSON.stringify(saveData));
}

/**
 * Load game from localStorage
 */
function loadGame() {
    if (!CONFIG.enableLocalStorage) return false;

    const saveData = localStorage.getItem('sudoku-save');
    if (!saveData) return false;

    try {
        const data = JSON.parse(saveData);

        // Check if save is recent (less than 24 hours old)
        if (Date.now() - data.timestamp > 24 * 60 * 60 * 1000) {
            return false;
        }

        gameState.board = data.board;
        gameState.solution = data.solution;
        gameState.given = data.given;
        gameState.pencilMarks = data.pencilMarks.map(arr => new Set(arr));
        gameState.mistakes = data.mistakes;
        gameState.difficulty = data.difficulty;
        gameState.timer = data.timer;

        // Start timer
        if (CONFIG.enableTimer) {
            gameState.timerInterval = setInterval(() => {
                gameState.timer++;
                updateTimer();
            }, 1000);
        }

        return true;
    } catch (e) {
        console.error('Failed to load game:', e);
        return false;
    }
}

// ============================================
// EVENT LISTENERS
// ============================================

function setupEventListeners() {
    // Difficulty buttons
    document.querySelectorAll('.difficulty-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const difficulty = btn.dataset.difficulty;
            document.querySelectorAll('.difficulty-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            initGame(difficulty);
        });
    });

    // Control buttons
    document.getElementById('undo-btn').addEventListener('click', undo);
    document.getElementById('erase-btn').addEventListener('click', eraseCell);
    document.getElementById('pencil-btn').addEventListener('click', togglePencilMode);
    document.getElementById('hint-btn').addEventListener('click', provideHint);

    // Number pad
    document.querySelectorAll('.number-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const num = parseInt(btn.dataset.number);
            placeNumber(num);
        });
    });

    // Action buttons
    document.getElementById('reset-btn').addEventListener('click', resetPuzzle);
    document.getElementById('new-game-btn').addEventListener('click', () => {
        initGame(gameState.difficulty);
    });

    // Message overlay
    document.getElementById('close-message-btn').addEventListener('click', closeMessage);

    // Global keyboard
    document.addEventListener('keydown', handleGlobalKeydown);
}

// ============================================
// INITIALIZATION
// ============================================

document.addEventListener('DOMContentLoaded', () => {
    setupEventListeners();

    // Try to load saved game, otherwise start new
    if (!loadGame()) {
        initGame('medium');
    } else {
        renderBoard();
        updateMistakes();
        updateTimer();
    }
});
