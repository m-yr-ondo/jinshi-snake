import {
  DEFAULT_SNAKE_SKIN_ID,
  SNAKE_SKINS,
  isSnakeSkinId,
  skinColorAtDistance,
  type JoinOptions,
  type SnakeSkinDefinition
} from '@jinshi-snake/shared';

const SKIN_STORAGE_KEY = 'jinshi-snake-skin';

export class JoinScreen {
  readonly element = document.createElement('div');
  private readonly nameInput = document.createElement('input');
  private readonly button = document.createElement('button');
  private readonly error = document.createElement('p');
  private selectedSkinId = storedSkinId();

  constructor(private readonly onJoin: (options: JoinOptions) => Promise<void>) {
    this.element.className = 'join-screen';
    this.nameInput.maxLength = 24;
    this.nameInput.placeholder = 'Your name';
    this.nameInput.value = localStorage.getItem('jinshi-snake-name') ?? '';
    this.button.className = 'primary';
    this.button.textContent = 'Enter the arena';
    this.error.className = 'join-error';

    const choices = document.createElement('div');
    choices.className = 'skin-grid';
    for (const skin of SNAKE_SKINS) {
      const choice = document.createElement('button');
      const selected = skin.id === this.selectedSkinId;
      choice.type = 'button';
      choice.className = `skin-choice${selected ? ' selected' : ''}`;
      choice.title = skin.name;
      choice.setAttribute('aria-label', `Choose ${skin.name} skin`);
      choice.setAttribute('aria-pressed', String(selected));
      const canvas = document.createElement('canvas');
      canvas.width = 120;
      canvas.height = 38;
      drawSkinPreview(canvas, skin);
      const name = document.createElement('span');
      name.textContent = skin.name;
      choice.append(canvas, name);
      choice.addEventListener('click', () => {
        const previous = choices.querySelector<HTMLElement>('.selected');
        previous?.classList.remove('selected');
        previous?.setAttribute('aria-pressed', 'false');
        choice.classList.add('selected');
        choice.setAttribute('aria-pressed', 'true');
        this.selectedSkinId = skin.id;
      });
      choices.append(choice);
    }

    const card = document.createElement('div');
    card.className = 'join-card';
    card.innerHTML =
      '<div class="logo-mark">🐍</div><h1>Jinshi Snake</h1><p class="tagline">Grow. Boost. Outcoil everyone.</p>';
    const label = document.createElement('label');
    label.className = 'field';
    label.textContent = 'Display name';
    label.append(this.nameInput);
    const skinLabel = document.createElement('p');
    skinLabel.className = 'skin-label';
    skinLabel.textContent = 'Choose your skin';
    card.append(label, skinLabel, choices, this.button, this.error);
    const hint = document.createElement('p');
    hint.className = 'controls-hint';
    hint.textContent = 'Move the mouse to steer • Hold Space or click to boost';
    card.append(hint);
    this.element.append(card);
    this.button.addEventListener('click', () => void this.submit());
    this.nameInput.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') void this.submit();
    });
  }

  hide(): void {
    this.element.style.display = 'none';
  }
  show(): void {
    this.element.style.display = 'grid';
  }

  private async submit(): Promise<void> {
    const displayName = this.nameInput.value.trim();
    if (!displayName) {
      this.error.textContent = 'Enter a display name.';
      return;
    }
    this.button.disabled = true;
    this.button.textContent = 'Connecting…';
    this.error.textContent = '';
    const playerId = getPlayerId();
    localStorage.setItem('jinshi-snake-name', displayName);
    localStorage.setItem(SKIN_STORAGE_KEY, this.selectedSkinId);
    try {
      await this.onJoin({ playerId, displayName, skinId: this.selectedSkinId });
      this.hide();
    } catch (error) {
      this.error.textContent = error instanceof Error ? error.message : 'Could not join the arena.';
      this.button.disabled = false;
      this.button.textContent = 'Enter the arena';
    }
  }
}

function storedSkinId(): string {
  const stored = localStorage.getItem(SKIN_STORAGE_KEY);
  return isSnakeSkinId(stored) ? stored : DEFAULT_SNAKE_SKIN_ID;
}

function drawSkinPreview(canvas: HTMLCanvasElement, skin: SnakeSkinDefinition): void {
  const context = canvas.getContext('2d');
  if (!context) return;
  const points = [
    { x: 10, y: 27 },
    { x: 29, y: 24 },
    { x: 48, y: 17 },
    { x: 68, y: 14 },
    { x: 89, y: 17 },
    { x: 108, y: 12 }
  ];
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.lineCap = 'round';
  context.lineJoin = 'round';
  context.strokeStyle = 'rgba(0, 0, 0, 0.4)';
  context.lineWidth = 13;
  context.beginPath();
  context.moveTo(points[0]!.x + 1, points[0]!.y + 2);
  for (const point of points.slice(1)) context.lineTo(point.x + 1, point.y + 2);
  context.stroke();

  let travelled = 0;
  for (let index = 0; index < points.length - 1; index += 1) {
    const start = points[index]!;
    const end = points[index + 1]!;
    const length = Math.hypot(end.x - start.x, end.y - start.y);
    context.strokeStyle = colorHex(skinColorAtDistance(skin, travelled + length / 2));
    context.lineWidth = 10;
    context.beginPath();
    context.moveTo(start.x, start.y);
    context.lineTo(end.x, end.y);
    context.stroke();
    travelled += length;
  }

  const head = points.at(-1)!;
  context.fillStyle = colorHex(skin.headColor);
  context.beginPath();
  context.arc(head.x, head.y, 5, 0, Math.PI * 2);
  context.fill();
  for (const offset of [-2, 2]) {
    context.fillStyle = '#ffffff';
    context.beginPath();
    context.arc(head.x + 2, head.y + offset, 1.5, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#07101f';
    context.beginPath();
    context.arc(head.x + 2.7, head.y + offset, 0.7, 0, Math.PI * 2);
    context.fill();
  }
}

function colorHex(color: number): string {
  return `#${color.toString(16).padStart(6, '0')}`;
}

function getPlayerId(): string {
  const stored = localStorage.getItem('jinshi-snake-player-id');
  if (stored) return stored;
  const created = `local_${crypto.randomUUID().replaceAll('-', '')}`;
  localStorage.setItem('jinshi-snake-player-id', created);
  return created;
}
