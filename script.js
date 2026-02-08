const X_CLASS = 'x';
const O_CLASS = 'o';
const WINNING_COMBINATIONS = [
    [0, 1, 2],
    [3, 4, 5],
    [6, 7, 8],
    [0, 3, 6],
    [1, 4, 7],
    [2, 5, 8],
    [0, 4, 8],
    [2, 4, 6]
];

const cellElements = document.querySelectorAll('[data-index]');
const board = document.getElementById('board');
const restartBtn = document.getElementById('restart-btn');
const modalRestartBtn = document.getElementById('modal-restart-btn');
const modal = document.getElementById('game-over-modal');
const winnerText = document.getElementById('winner-text');
const celebrationText = document.getElementById('celebration-text');
const probBar = document.getElementById('prob-bar');
const probText = document.getElementById('prob-text');
const turnIndicator = document.getElementById('current-turn');
const btnEasy = document.getElementById('btn-easy');
const btnHard = document.getElementById('btn-hard');

let circleTurn; // false = X's turn, true = O's turn
let gameActive = true;
let boardState = Array(9).fill(null); // Tracks 'x', 'o', or null
let difficulty = 'HARD'; // Default

// Difficulty Selectors
btnEasy.addEventListener('click', () => setDifficulty('EASY'));
btnHard.addEventListener('click', () => setDifficulty('HARD'));

function setDifficulty(level) {
    difficulty = level;
    if (level === 'EASY') {
        btnEasy.classList.add('active');
        btnHard.classList.remove('active');
    } else {
        btnHard.classList.add('active');
        btnEasy.classList.remove('active');
    }
    startGame(); // Restart on change
}

startGame();

restartBtn.addEventListener('click', startGame);
modalRestartBtn.addEventListener('click', startGame);

function startGame() {
    circleTurn = false;
    gameActive = true;
    boardState.fill(null);
    cellElements.forEach(cell => {
        cell.classList.remove(X_CLASS);
        cell.classList.remove(O_CLASS);
        cell.classList.remove('taken');
        cell.textContent = '';
        cell.removeEventListener('click', handleClick);
        cell.addEventListener('click', handleClick, { once: true });
        cell.style.filter = ''; // Reset glow
    });
    modal.classList.remove('visible');
    modal.classList.add('hidden');
    updateTurnIndicator();
    updateProbability();
}

function handleClick(e) {
    if (!gameActive) return;

    const cell = e.target;
    // Prevent clicking occupied cells (though once:true handles this, logic double check)
    if (cell.classList.contains('taken')) return;
    const currentClass = circleTurn ? O_CLASS : X_CLASS;
    const index = parseInt(cell.getAttribute('data-index'));

    // Place Mark
    placeMark(cell, currentClass, index);

    // Check Win/Draw
    if (checkWin(currentClass, boardState)) {
        endGame(false);
    } else if (isDraw()) {
        endGame(true);
    } else {
        // Swap Turns
        swapTurns();
        updateProbability();

        // AI Turn
        if (circleTurn && gameActive) {
            setTimeout(makeAIMove, 500); // Small delay for realism
        }
    }
}

function placeMark(cell, currentClass, index) {
    boardState[index] = currentClass;
    cell.classList.add(currentClass);
    cell.classList.add('taken');
    cell.textContent = currentClass.toUpperCase(); // Text for pixel font
}

function swapTurns() {
    circleTurn = !circleTurn;
    updateTurnIndicator();
}

function updateTurnIndicator() {
    turnIndicator.textContent = circleTurn ? "AI (O)" : "PLAYER (X)";
    turnIndicator.className = circleTurn ? "player-o" : "player-x";
    if (circleTurn) {
        turnIndicator.style.color = "var(--neon-yellow)";
        turnIndicator.style.textShadow = "0 0 10px var(--neon-yellow)";
    } else {
        turnIndicator.style.color = "var(--neon-cyan)";
        turnIndicator.style.textShadow = "0 0 10px var(--neon-cyan)";
    }
}

function makeAIMove() {
    if (!gameActive) return;

    let bestMoveIndex;

    if (difficulty === 'EASY') {
        // Random available move
        const availSpots = boardState.map((val, idx) => val === null ? idx : null).filter(val => val !== null);
        if (availSpots.length > 0) {
            const randomIndex = Math.floor(Math.random() * availSpots.length);
            bestMoveIndex = availSpots[randomIndex];
        }
    } else {
        // Hard: Minimax
        bestMoveIndex = minimax(boardState, O_CLASS).index;
    }

    if (bestMoveIndex !== undefined) {
        const cell = cellElements[bestMoveIndex];
        placeMark(cell, O_CLASS, bestMoveIndex);

        if (checkWin(O_CLASS, boardState)) {
            endGame(false);
        } else if (isDraw()) {
            endGame(true);
        } else {
            swapTurns();
            updateProbability();
        }
    }
}

// Check if a specific player has won on a specific board state
function checkWin(currentClass, currentBoard) {
    return WINNING_COMBINATIONS.some(combination => {
        return combination.every(index => {
            return currentBoard[index] === currentClass;
        });
    });
}

function isDraw() {
    return boardState.every(cell => cell !== null);
}

function endGame(draw) {
    gameActive = false;
    modal.classList.remove('hidden');
    // Force a reflow to enable transition if needed, though 'visible' does the opacity
    // slightly delay adding visible to allow display:flex to apply first
    requestAnimationFrame(() => {
        modal.classList.add('visible');
    });

    if (draw) {
        winnerText.textContent = "It's a Draw!";
        winnerText.className = "neon-text-violet"; // Reuse or add new color class
        celebrationText.textContent = "No one wins this round.";
    } else {
        const winner = circleTurn ? "AI (O)" : "PLAYER (X)";
        winnerText.textContent = `${winner} WINS!`;

        if (circleTurn) {
            // AI Wins
            celebrationText.textContent = "GAME OVER. The machines have risen.";
            winnerText.style.color = "var(--neon-yellow)";
            winnerText.style.textShadow = "0 0 20px var(--neon-yellow)";
        } else {
            // Player Wins
            celebrationText.textContent = "WINNER WINNER CHICKEN DINNER 🐔🎉";
            winnerText.style.color = "var(--neon-pink)";
            winnerText.style.textShadow = "0 0 20px var(--neon-pink)";
        }
        highlightWinningCombination(circleTurn ? O_CLASS : X_CLASS);
    }
}

function highlightWinningCombination(currentClass) {
    WINNING_COMBINATIONS.forEach(combination => {
        if (combination.every(index => boardState[index] === currentClass)) {
            combination.forEach(index => {
                cellElements[index].style.filter = `drop-shadow(0 0 20px ${currentClass === X_CLASS ? 'var(--neon-cyan)' : 'var(--neon-yellow)'})`;
            });
        }
    });
}

// --- Minimax & Probability Logic ---

// Returns { index, score }
function minimax(newBoard, player) {
    // Available spots
    const availSpots = newBoard.map((val, idx) => val === null ? idx : null).filter(val => val !== null);

    // Terminal States
    if (checkWin(X_CLASS, newBoard)) {
        return { score: -10 };
    } else if (checkWin(O_CLASS, newBoard)) {
        return { score: 10 };
    } else if (availSpots.length === 0) {
        return { score: 0 };
    }

    const moves = [];

    for (let i = 0; i < availSpots.length; i++) {
        const move = {};
        move.index = availSpots[i];

        // Make move
        newBoard[availSpots[i]] = player;

        if (player === O_CLASS) {
            const result = minimax(newBoard, X_CLASS);
            move.score = result.score;
        } else {
            const result = minimax(newBoard, O_CLASS);
            move.score = result.score;
        }

        // Reset board
        newBoard[availSpots[i]] = null;
        moves.push(move);
    }

    let bestMove;
    if (player === O_CLASS) {
        let bestScore = -10000;
        for (let i = 0; i < moves.length; i++) {
            if (moves[i].score > bestScore) {
                bestScore = moves[i].score;
                bestMove = i;
            }
        }
    } else {
        let bestScore = 10000;
        for (let i = 0; i < moves.length; i++) {
            if (moves[i].score < bestScore) {
                bestScore = moves[i].score;
                bestMove = i;
            }
        }
    }

    return moves[bestMove];
}

// Heuristic Probability Calculation
// We use a heuristic "Winning Potential" instead of full recursive probability 
// to keep the UI snappy and give a dynamic "progress bar" feel.
function updateProbability() {
    let xPotentials = 0;
    let oPotentials = 0;

    // Check if game over first
    if (checkWin(X_CLASS, boardState)) {
        updateBar(100);
        return;
    }
    if (checkWin(O_CLASS, boardState)) {
        updateBar(0);
        return;
    }
    if (isDraw()) {
        updateBar(50);
        return;
    }

    WINNING_COMBINATIONS.forEach(comb => {
        const hasX = comb.some(i => boardState[i] === X_CLASS);
        const hasO = comb.some(i => boardState[i] === O_CLASS);

        // If a line has no O's, it's a potential win for X
        if (!hasO) {
            // Weight lines that are closer to completion higher
            // e.g. X X _ (weight 9) > X _ _ (weight 3) > _ _ _ (weight 1)
            const xCount = comb.filter(i => boardState[i] === X_CLASS).length;
            xPotentials += Math.pow(3, xCount);
        }

        // If a line has no X's, it's a potential win for O
        if (!hasX) {
            const oCount = comb.filter(i => boardState[i] === O_CLASS).length;
            oPotentials += Math.pow(3, oCount);
        }
    });

    const total = xPotentials + oPotentials;
    let percent = 50;

    // Calculate percentage chance for X
    if (total > 0) {
        percent = Math.round((xPotentials / total) * 100);
    }

    updateBar(percent);
}

function updateBar(percent) {
    probBar.style.width = `${percent}%`;
    probText.textContent = `${percent}%`;

    if (percent >= 60) {
        probBar.style.background = 'var(--neon-cyan)';
        probBar.style.boxShadow = '0 0 10px var(--neon-cyan)';
    } else if (percent <= 30) {
        probBar.style.background = '#ff0055'; // Red-ish pink
        probBar.style.boxShadow = '0 0 10px #ff0055';
    } else {
        probBar.style.background = 'var(--neon-yellow)';
        probBar.style.boxShadow = '0 0 10px var(--neon-yellow)';
    }
}
