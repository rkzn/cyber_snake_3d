import { Face, Direction, Position } from './types';
import { GRID_SIZE } from './constants';

// Helper to create random position
export const getRandomPosition = (snake: Position[]): Position => {
  let pos: Position;
  let collision;
  do {
    pos = {
      face: Math.floor(Math.random() * 6),
      u: Math.floor(Math.random() * GRID_SIZE),
      v: Math.floor(Math.random() * GRID_SIZE)
    };
    // eslint-disable-next-line no-loop-func
    collision = snake.some(s => s.face === pos.face && s.u === pos.u && s.v === pos.v);
  } while (collision);
  return pos;
};

export const checkCollision = (head: Position, snake: Position[]): boolean => {
  // Start from index 1 because head (index 0) will obviously overlap with itself in the new state array
  // However, here 'snake' is the *current* snake before move is committed, so we check if 'head' exists in it.
  // Actually, in a classic snake loop, we calculate new head, check against body.
  // 'snake' here is the body excluding the new head.
  return snake.some(s => s.face === head.face && s.u === head.u && s.v === head.v);
};

// The core complexity: moving between 3D faces
export const calculateNextPosition = (
  head: Position, 
  direction: Direction
): { pos: Position; dir: Direction } => {
  let { face, u, v } = head;
  let newDir = direction;

  // Apply movement
  if (direction === Direction.UP) v += 1;
  else if (direction === Direction.DOWN) v -= 1;
  else if (direction === Direction.RIGHT) u += 1;
  else if (direction === Direction.LEFT) u -= 1;

  // Check boundaries
  if (u >= 0 && u < GRID_SIZE && v >= 0 && v < GRID_SIZE) {
    return { pos: { face, u, v }, dir: newDir };
  }

  // Transition logic
  // We map the cube faces as follows:
  // 0: Front, 1: Right, 2: Back, 3: Left, 4: Top, 5: Bottom
  
  // Transition Logic Table
  // When leaving a face, we enter a neighbor. We also might need to transform coordinates and direction.
  
  if (face === Face.FRONT) { // 0
    if (u >= GRID_SIZE) { // Right edge -> Right Face (1)
      face = Face.RIGHT; u = 0; // Enter left side
    } else if (u < 0) { // Left edge -> Left Face (3)
      face = Face.LEFT; u = GRID_SIZE - 1; // Enter right side
    } else if (v >= GRID_SIZE) { // Top edge -> Top Face (4)
      face = Face.TOP; v = 0; // Enter bottom side
    } else if (v < 0) { // Bottom edge -> Bottom Face (5)
      face = Face.BOTTOM; v = GRID_SIZE - 1; // Enter top side
    }
  } 
  else if (face === Face.RIGHT) { // 1
    if (u >= GRID_SIZE) { // Right edge -> Back Face (2)
      face = Face.BACK; u = 0;
    } else if (u < 0) { // Left edge -> Front Face (0)
      face = Face.FRONT; u = GRID_SIZE - 1;
    } else if (v >= GRID_SIZE) { // Top edge -> Top Face (4)
      face = Face.TOP; 
      // Right Top connects to Top Right. 
      // Moving Up on Right => enters Top at Right edge (u=GS-1), moving Left.
      // Coordinate transform: new_u = GRID_SIZE - 1, new_v = old_u (entered at u=x). 
      // Wait, entering at specific U. 
      // Right Face Top Edge (v=GS) aligns with Top Face Right Edge (u=GS).
      // Mapping: Right(x, GS) -> Top(GS, x). Direction Up -> Left.
      u = GRID_SIZE - 1; 
      v = head.u; // The old U position determines where we land on the edge
      newDir = Direction.LEFT;
    } else if (v < 0) { // Bottom edge -> Bottom Face (5)
      // Right Bottom connects to Bottom Right.
      // Moving Down on Right => enters Bottom at Right edge (u=GS-1), moving Left.
      face = Face.BOTTOM;
      u = GRID_SIZE - 1;
      v = GRID_SIZE - 1 - head.u; // Inverted because bottom unwraps differently? 
      // Let's visualize: Bottom face standard view: (0,0) is bottom-left.
      // Right face (1) is to the "Right" of Bottom? No, Bottom is below Front. Right is to right of Front.
      // Bottom(5) Right Edge connects to Right(1) Bottom Edge.
      // If we go Down on Right (u=fixed, v=-1), we hit Bottom.
      // On Bottom face, Up is Front. Right is Right.
      // So we enter Bottom from the Right side.
      newDir = Direction.LEFT;
    }
  }
  else if (face === Face.BACK) { // 2
    if (u >= GRID_SIZE) { // Right edge -> Left Face (3)
      face = Face.LEFT; u = 0;
    } else if (u < 0) { // Left edge -> Right Face (1)
      face = Face.RIGHT; u = GRID_SIZE - 1;
    } else if (v >= GRID_SIZE) { // Top edge -> Top Face (4)
      // Back Top connects to Top Top.
      // Moving Up on Back (v=GS) -> Top (v=GS), moving Down.
      face = Face.TOP;
      v = GRID_SIZE - 1;
      u = GRID_SIZE - 1 - head.u; // Inverted X
      newDir = Direction.DOWN;
    } else if (v < 0) { // Bottom edge -> Bottom Face (5)
      // Back Bottom connects to Bottom Bottom.
      // Moving Down on Back -> Top of Bottom? No, Bottom of Bottom.
      // Standard unwrapping: Back is usually "Upside down" relative to front if you go over the top.
      // Let's assume standard cubemap adjacency.
      // Back Bottom connects to Bottom Bottom (v=0).
      face = Face.BOTTOM;
      v = 0;
      u = GRID_SIZE - 1 - head.u;
      newDir = Direction.UP;
    }
  }
  else if (face === Face.LEFT) { // 3
    if (u >= GRID_SIZE) { // Right edge -> Front Face (0)
      face = Face.FRONT; u = 0;
    } else if (u < 0) { // Left edge -> Back Face (2)
      face = Face.BACK; u = GRID_SIZE - 1;
    } else if (v >= GRID_SIZE) { // Top edge -> Top Face (4)
      // Left Top connects to Top Left.
      // Moving Up on Left -> Enters Top at Left edge (u=0), moving Right.
      face = Face.TOP;
      u = 0;
      v = GRID_SIZE - 1 - head.u; // Connects so that Left(u) matches Top(v)
      // Actually simple: Left(u=fixed, v=GS) -> Top(u=0, v=x). 
      // Wait, on Left face, u varies 0..GS. At the top edge, u determines where on the Top-Left edge we land.
      // Left Edge of Top is u=0. v varies.
      // As we move right on Left Face (increasing u), we move "Down" on Top Face (decreasing v)?
      // Let's simplify: Left Top (v=GS) connects to Top Left (u=0).
      // Coord: new_v = GRID_SIZE - 1 - old_u.
      v = head.u; // Or inverted? Let's try direct.
      newDir = Direction.RIGHT;
    } else if (v < 0) { // Bottom edge -> Bottom Face (5)
      // Left Bottom connects to Bottom Left.
      // Moving Down on Left -> Enters Bottom at Left edge (u=0), moving Right.
      face = Face.BOTTOM;
      u = 0;
      v = head.u; 
      newDir = Direction.RIGHT;
    }
  }
  else if (face === Face.TOP) { // 4
    if (u >= GRID_SIZE) { // Right edge -> Right Face (1)
       // Top Right (u=GS) -> Right Top (v=GS).
       // Moving Right on Top -> Enters Right Face from Top, moving Down.
       face = Face.RIGHT;
       v = GRID_SIZE - 1;
       u = GRID_SIZE - 1 - head.v; // Conserve relative position
       newDir = Direction.DOWN;
    } else if (u < 0) { // Left edge -> Left Face (3)
       // Top Left -> Left Top.
       // Moving Left on Top -> Enters Left Face from Top, moving Down.
       face = Face.LEFT;
       v = GRID_SIZE - 1;
       u = head.v;
       newDir = Direction.DOWN;
    } else if (v >= GRID_SIZE) { // Top edge -> Back Face (2)
       // Top Top -> Back Top.
       // Moving Up on Top -> Enters Back from Top, moving Down.
       face = Face.BACK;
       v = GRID_SIZE - 1;
       u = GRID_SIZE - 1 - head.u; // Invert X
       newDir = Direction.DOWN;
    } else if (v < 0) { // Bottom edge -> Front Face (0)
       face = Face.FRONT; v = GRID_SIZE - 1;
    }
  }
  else if (face === Face.BOTTOM) { // 5
    if (u >= GRID_SIZE) { // Right edge -> Right Face (1)
       // Bottom Right -> Right Bottom.
       // Moving Right on Bottom -> Enters Right from Bottom, moving Up.
       face = Face.RIGHT;
       v = 0;
       u = head.v;
       newDir = Direction.UP;
    } else if (u < 0) { // Left edge -> Left Face (3)
       // Bottom Left -> Left Bottom.
       // Moving Left on Bottom -> Enters Left from Bottom, moving Up.
       face = Face.LEFT;
       v = 0;
       u = GRID_SIZE - 1 - head.v;
       newDir = Direction.UP;
    } else if (v >= GRID_SIZE) { // Top edge -> Front Face (0)
       face = Face.FRONT; v = 0;
    } else if (v < 0) { // Bottom edge -> Back Face (2)
       // Bottom Bottom -> Back Bottom.
       // Moving Down on Bottom -> Enters Back from Bottom, moving Up.
       face = Face.BACK;
       v = 0;
       u = GRID_SIZE - 1 - head.u;
       newDir = Direction.UP;
    }
  }

  // Safety clamp
  u = Math.max(0, Math.min(GRID_SIZE - 1, u));
  v = Math.max(0, Math.min(GRID_SIZE - 1, v));

  return { pos: { face, u, v }, dir: newDir };
};