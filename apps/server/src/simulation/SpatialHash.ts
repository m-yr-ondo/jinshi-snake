export interface Bounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export class SpatialHash<T> {
  private readonly cells = new Map<string, Set<T>>();

  constructor(private readonly cellSize: number) {}

  clear(): void {
    this.cells.clear();
  }

  insert(item: T, bounds: Bounds): void {
    this.forCells(bounds, (key) => {
      let cell = this.cells.get(key);
      if (!cell) {
        cell = new Set<T>();
        this.cells.set(key, cell);
      }
      cell.add(item);
    });
  }

  query(bounds: Bounds): Set<T> {
    const result = new Set<T>();
    this.forCells(bounds, (key) => {
      for (const item of this.cells.get(key) ?? []) result.add(item);
    });
    return result;
  }

  private forCells(bounds: Bounds, callback: (key: string) => void): void {
    const minCellX = Math.floor(bounds.minX / this.cellSize);
    const maxCellX = Math.floor(bounds.maxX / this.cellSize);
    const minCellY = Math.floor(bounds.minY / this.cellSize);
    const maxCellY = Math.floor(bounds.maxY / this.cellSize);
    for (let x = minCellX; x <= maxCellX; x += 1) {
      for (let y = minCellY; y <= maxCellY; y += 1) callback(`${x}:${y}`);
    }
  }
}
