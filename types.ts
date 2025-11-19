export enum Face {
  FRONT = 0,
  RIGHT = 1,
  BACK = 2,
  LEFT = 3,
  TOP = 4,
  BOTTOM = 5
}

export enum Direction {
  UP = 0,
  RIGHT = 1,
  DOWN = 2,
  LEFT = 3
}

export interface Position {
  face: Face;
  u: number; // Grid coordinates on the face (0 to GRID_SIZE - 1)
  v: number;
}

export interface GameState {
  snake: Position[];
  food: Position;
  direction: Direction;
  nextDirection: Direction; // Prevent double-turn bug
  isPlaying: boolean;
  isGameOver: boolean;
  score: number;
}