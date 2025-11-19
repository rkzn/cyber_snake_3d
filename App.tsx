import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Face, Direction, GameState, Position } from './types';
import { GRID_SIZE, TICK_RATE } from './constants';
import { calculateNextPosition, getRandomPosition, checkCollision } from './logic';
import Game3D from './components/Game3D';

const INITIAL_STATE: GameState = {
  snake: [
    { face: Face.FRONT, u: Math.floor(GRID_SIZE/2), v: Math.floor(GRID_SIZE/2) },
    { face: Face.FRONT, u: Math.floor(GRID_SIZE/2), v: Math.floor(GRID_SIZE/2) - 1 },
    { face: Face.FRONT, u: Math.floor(GRID_SIZE/2), v: Math.floor(GRID_SIZE/2) - 2 },
  ],
  food: { face: Face.FRONT, u: Math.floor(GRID_SIZE/2), v: Math.floor(GRID_SIZE/2) + 5 }, // Initial dummy, reset on start
  direction: Direction.UP,
  nextDirection: Direction.UP,
  isPlaying: false,
  isGameOver: false,
  score: 0,
};

export default function App() {
  const [gameState, setGameState] = useState<GameState>(INITIAL_STATE);
  const gameLoopRef = useRef<number | null>(null);

  // Input handling
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      setGameState(prev => {
        if (!prev.isPlaying) return prev;
        
        let newDir = prev.nextDirection;

        // Prevent 180 degree turns
        switch (e.key) {
          case 'ArrowUp':
          case 'w':
          case 'W':
            if (prev.direction !== Direction.DOWN) newDir = Direction.UP;
            break;
          case 'ArrowDown':
          case 's':
          case 'S':
            if (prev.direction !== Direction.UP) newDir = Direction.DOWN;
            break;
          case 'ArrowLeft':
          case 'a':
          case 'A':
            if (prev.direction !== Direction.RIGHT) newDir = Direction.LEFT;
            break;
          case 'ArrowRight':
          case 'd':
          case 'D':
            if (prev.direction !== Direction.LEFT) newDir = Direction.RIGHT;
            break;
        }
        return { ...prev, nextDirection: newDir };
      });
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Game Loop
  const tick = useCallback(() => {
    setGameState(prev => {
      if (!prev.isPlaying || prev.isGameOver) return prev;

      const head = prev.snake[0];
      const currentDir = prev.nextDirection; // Commit the input direction

      const { pos: newHead, dir: finalDir } = calculateNextPosition(head, currentDir);

      // Check Collision with Self
      // We pass prev.snake.slice(0, -1) because the tail will move, unless we eat. 
      // Actually, standard logic: check against current body segments.
      if (checkCollision(newHead, prev.snake)) {
        return { ...prev, isGameOver: true, isPlaying: false };
      }

      const newSnake = [newHead, ...prev.snake];
      let newFood = prev.food;
      let newScore = prev.score;
      let shouldGrow = false;

      // Check Food
      if (newHead.face === prev.food.face && newHead.u === prev.food.u && newHead.v === prev.food.v) {
        newScore += 10;
        shouldGrow = true;
        newFood = getRandomPosition(newSnake);
      } else {
        newSnake.pop(); // Remove tail
      }

      return {
        ...prev,
        snake: newSnake,
        food: newFood,
        score: newScore,
        direction: finalDir, // Update direction if it changed due to face transition
        nextDirection: finalDir // Sync input direction
      };
    });
  }, []);

  useEffect(() => {
    if (gameState.isPlaying && !gameState.isGameOver) {
      gameLoopRef.current = window.setInterval(tick, TICK_RATE);
    } else if (gameLoopRef.current) {
      clearInterval(gameLoopRef.current);
    }
    return () => {
      if (gameLoopRef.current) clearInterval(gameLoopRef.current);
    };
  }, [gameState.isPlaying, gameState.isGameOver, tick]);

  const startGame = () => {
    const startSnake = INITIAL_STATE.snake;
    setGameState({
      ...INITIAL_STATE,
      snake: startSnake,
      food: getRandomPosition(startSnake),
      isPlaying: true,
    });
  };

  return (
    <div className="relative w-full h-screen bg-neutral-900">
      {/* 3D Canvas Layer */}
      <div className="absolute inset-0 z-0">
        <Game3D gameState={gameState} />
      </div>

      {/* UI Overlay Layer */}
      <div className="absolute inset-0 z-10 pointer-events-none flex flex-col justify-between p-8">
        {/* Header */}
        <div className="flex justify-between items-start">
          <div>
            <h1 className="text-4xl font-bold text-cyan-400 drop-shadow-[0_0_10px_rgba(34,211,238,0.8)]">
              CUBE SNAKE
            </h1>
            <p className="text-cyan-200 text-sm opacity-70 mt-1">WASD or Arrows to move</p>
          </div>
          <div className="text-right">
            <div className="text-xs uppercase tracking-widest text-gray-400">Score</div>
            <div className="text-5xl font-mono font-bold text-white drop-shadow-[0_0_15px_rgba(255,255,255,0.5)]">
              {gameState.score.toString().padStart(4, '0')}
            </div>
          </div>
        </div>

        {/* Center Menu (Game Over / Start) */}
        {(!gameState.isPlaying || gameState.isGameOver) && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-auto bg-black/40 backdrop-blur-sm">
            <div className="bg-neutral-900/90 border border-cyan-500/30 p-12 rounded-2xl text-center shadow-[0_0_50px_rgba(0,255,204,0.1)] backdrop-blur-md max-w-md w-full transform transition-all">
              
              {gameState.isGameOver ? (
                <div className="mb-8">
                  <h2 className="text-red-500 text-3xl font-bold tracking-wider mb-2 animate-pulse">GAME OVER</h2>
                  <p className="text-gray-300">Final Score: <span className="text-white font-bold">{gameState.score}</span></p>
                </div>
              ) : (
                 <div className="mb-8">
                   <div className="text-6xl mb-4">🐍</div>
                   <p className="text-gray-400">Navigate the snake across the 3D cube.</p>
                 </div>
              )}

              <button
                onClick={startGame}
                className="group relative px-8 py-4 bg-transparent overflow-hidden rounded-lg text-cyan-400 border border-cyan-500/50 shadow-[0_0_20px_rgba(6,182,212,0.2)] hover:shadow-[0_0_30px_rgba(6,182,212,0.5)] transition-all duration-300"
              >
                <div className="absolute inset-0 w-full h-full bg-cyan-500/10 group-hover:bg-cyan-500/20 transition-all duration-300" />
                <span className="relative font-bold tracking-widest text-lg">
                  {gameState.isGameOver ? 'TRY AGAIN' : 'START GAME'}
                </span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}