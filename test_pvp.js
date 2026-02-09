
// MOCK DOM
const globalClickHandlers = {};
const mockClassList = () => ({
    classes: new Set(),
    add: function (c) { this.classes.add(c); },
    remove: function (c) { this.classes.delete(c); },
    contains: function (c) { return this.classes.has(c); }
});

const createMockElement = (id, index) => ({
    id: id,
    classList: mockClassList(),
    style: {},
    textContent: '',
    getAttribute: (attr) => index !== undefined ? index.toString() : null,
    addEventListener: (event, handler) => {
        if (event === 'click' && index !== undefined) {
            globalClickHandlers[index] = handler;
        }
    },
    removeEventListener: () => { },
    // For canvas
    getContext: () => ({
        save: () => { }, restore: () => { }, beginPath: () => { }, arc: () => { }, fill: () => { }, fillRect: () => { }, clearRect: () => { }, shadowBlur: 0, shadowColor: ''
    })
});

global.document = {
    getElementById: (id) => createMockElement(id),
    querySelectorAll: (selector) => {
        if (selector === '[data-index]') {
            return Array.from({ length: 9 }, (_, i) => createMockElement('cell', i));
        }
        return [];
    }
};

global.window = {
    innerWidth: 1024,
    innerHeight: 768,
    addEventListener: () => { }
};
global.requestAnimationFrame = (cb) => setTimeout(cb, 16);
global.cancelAnimationFrame = (id) => clearTimeout(id);
global.alert = console.log;

// --- PASTE SCRIPT.JS CONTENT BELOW ---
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
const btn1P = document.getElementById('btn-1p');
const btn2P = document.getElementById('btn-2p');
const difficultyContainer = document.getElementById('difficulty-container');

let circleTurn; // false = X's turn, true = O's turn
let gameActive = true;
let boardState = Array(9).fill(null); // Tracks 'x', 'o', or null
let difficulty = 'HARD'; // Default
let gameMode = 'PvAI'; // 'PvAI' (1 Player) or 'PvP' (2 Players)

// Mode Selectors
btn1P.addEventListener('click', () => setGameMode('PvAI'));
btn2P.addEventListener('click', () => setGameMode('PvP'));

function setGameMode(mode) {
    gameMode = mode;
    if (mode === 'PvAI') {
        btn1P.classList.add('active');
        btn2P.classList.remove('active');
        difficultyContainer.style.display = 'flex'; // Show difficulty options
    } else {
        btn2P.classList.add('active');
        btn1P.classList.remove('active');
        difficultyContainer.style.display = 'none'; // Hide difficulty options (not successful in PvP)
    }
    startGame();
}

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

        // AI Turn (Only in PvAI mode and if it's AI's turn)
        if (gameMode === 'PvAI' && circleTurn && gameActive) {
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
    if (gameMode === 'PvAI') {
        turnIndicator.textContent = circleTurn ? "AI (O)" : "PLAYER (X)";
    } else {
        turnIndicator.textContent = circleTurn ? "PLAYER 2 (O)" : "PLAYER 1 (X)";
    }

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

// --- Celebration / Fireworks Logic ---

const canvas = document.getElementById('celebration-canvas');
const ctx = canvas.getContext('2d');
let animationId;
let particles = [];

function resizeCanvas() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
}
// window.addEventListener('resize', resizeCanvas); // Mocked out
resizeCanvas();

class Particle {
    constructor(x, y, color) {
        this.x = x;
        this.y = y;
        this.color = color;
        this.radius = Math.random() * 3 + 1;
        this.velocity = {
            x: (Math.random() - 0.5) * 6,
            y: (Math.random() - 0.5) * 6
        };
        this.alpha = 1;
        this.friction = 0.96;
        this.gravity = 0.05;
    }

    draw() {
        ctx.save();
        ctx.globalAlpha = this.alpha;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2, false);
        ctx.fillStyle = this.color;
        ctx.shadowBlur = 10;
        ctx.shadowColor = this.color;
        ctx.fill();
        ctx.restore();
    }

    update() {
        this.draw();
        this.velocity.x *= this.friction;
        this.velocity.y *= this.friction;
        this.velocity.y += this.gravity;
        this.x += this.velocity.x;
        this.y += this.velocity.y;
        this.alpha -= 0.01;
    }
}

function spawnFirework() {
    const x = Math.random() * canvas.width;
    const y = Math.random() * canvas.height / 2; // Upper half
    const colors = ['#ff00ff', '#00ffff', '#ffff00', '#bc13fe', '#ffffff'];
    const color = colors[Math.floor(Math.random() * colors.length)];

    for (let i = 0; i < 30; i++) {
        particles.push(new Particle(x, y, color));
    }
}

function animate() {
    animationId = requestAnimationFrame(animate);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.1)'; // Trails
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    if (Math.random() < 0.05) { // Spawn rate
        spawnFirework();
    }

    particles.forEach((particle, index) => {
        if (particle.alpha > 0) {
            particle.update();
        } else {
            particles.splice(index, 1);
        }
    });
}

function startCelebration() {
    particles = [];
    if (animationId) cancelAnimationFrame(animationId);
    animate();
}

function stopCelebration() {
    if (animationId) cancelAnimationFrame(animationId);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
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
        winnerText.className = "neon-text-violet";
        celebrationText.textContent = "No one wins this round.";
        stopCelebration();
    } else {
        let winnerName;
        if (gameMode === 'PvAI') {
            winnerName = circleTurn ? "AI (O)" : "PLAYER (X)";
        } else {
            winnerName = circleTurn ? "PLAYER 2 (O)" : "PLAYER 1 (X)";
        }

        winnerText.textContent = `${winnerName} WINS!`;

        if (gameMode === 'PvAI' && circleTurn) {
            // AI Wins
            celebrationText.textContent = "GAME OVER. The machines have risen.";
            winnerText.className = "neon-text-yellow"; // Reset class
            winnerText.style.color = "var(--neon-yellow)";
            winnerText.style.textShadow = "0 0 20px var(--neon-yellow)";
            stopCelebration();
        } else {
            // Human Wins (Player 1 or Player 2)
            if (gameMode === 'PvP') {
                celebrationText.textContent = circleTurn ? "Player 2 is the champion! 🏆" : "Player 1 is the champion! 🏆";
            } else {
                celebrationText.textContent = "WINNER WINNER CHICKEN DINNER 🐔🎉";
            }

            winnerText.className = "rainbow-text"; // Add rainbow animation
            winnerText.style.color = ""; // Let class handle it
            winnerText.style.textShadow = "";
            startCelebration();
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
// --- END SCRIPT.JS CONTENT ---

// --- TEST RUNNER ---

console.log('--- STARTING LOGIC TEST ---');

// 1. Initialize
console.log('Test 1: Check Initial State');
if (gameMode !== 'PvAI') throw new Error('Initial mode should be PvAI');
if (difficulty !== 'HARD') throw new Error('Initial difficulty should be HARD');

// 2. Switch to PvP
console.log('Test 2: Switching to PvP');
// Simulate button click
if (!setGameMode) throw new Error("setGameMode not found");
setGameMode('PvP');

if (gameMode !== 'PvP') throw new Error(`GameMode is ${gameMode}, expected PvP`);
if (difficultyContainer.style.display !== 'none') throw new Error('Difficulty options should be hidden in PvP');

// 3. Play Turn 1 (Human X)
console.log('Test 3: Player 1 (X) Move');
// Simulate click on cell 0
globalClickHandlers[0]({ target: cellElements[0] });

if (boardState[0] !== 'x') throw new Error('Cell 0 expected x');
if (circleTurn !== true) throw new Error('Turn should be O now');
if (cellElements[0].textContent !== 'X') throw new Error('UI Text not updated');

// 4. Play Turn 2 (Human O)
console.log('Test 4: Player 2 (O) Move');
// Simulate click on cell 1
globalClickHandlers[1]({ target: cellElements[1] });

if (boardState[1] !== 'o') throw new Error('Cell 1 expected o');
if (circleTurn !== false) throw new Error('Turn should be X now');
if (cellElements[1].textContent !== 'O') throw new Error('UI Text not updated');

// 5. Verify NO AI MOVE occurred
console.log('Test 5: Verify AI Silence');
// Check that other cells are null. AI would have moved instantly or set a timeout.
// We are mocked, so timeout would trigger via our fake requestAnimationFrame or if we waited.
// Our mock setTimeout calls immediately? No, node setTimeout.
// But we didn't mock setTimeout in the script part.
// The script uses: setTimeout(makeAIMove, 500);
// We can check if boardState has any extra moves.
// In step 3 (X move), if mode was PvAI, AI would be triggered.
// But we are in PvP. So check for unexpected extra moves.
const moves = boardState.filter(x => x !== null).length;
if (moves > 2) throw new Error(`Found ${moves} moves, expected 2. AI might have played.`);

// 6. Test Win Condition
console.log('Test 6: Win Condition');
// X on 0, O on 1.
// X on 3
globalClickHandlers[3]({ target: cellElements[3] });
// O on 4
globalClickHandlers[4]({ target: cellElements[4] });
// X on 6 -> WIN (0, 3, 6)
globalClickHandlers[6]({ target: cellElements[6] });

if (checkWin('x', boardState) !== true) throw new Error('X should have won');
if (winnerText.textContent.includes('WINS')) console.log('Win message updated correctly: ' + winnerText.textContent);
else throw new Error('Win message not updated');

console.log('--- TEST PASSED: PvP Logic Verification Successful ---');
