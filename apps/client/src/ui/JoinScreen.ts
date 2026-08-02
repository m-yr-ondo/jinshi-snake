import {
  DEFAULT_SNAKE_SKIN_ID,
  SNAKE_SKINS,
  isSnakeSkinId,
  skinColorAtDistance,
  type JoinOptions,
  type SnakeSkinDefinition
} from '@jinshi-snake/shared';

const SKIN_STORAGE_KEY = 'jinshi-snake-skin';

export interface JoinIdentity {
  playerId: string;
  displayName: string;
  guildId?: string;
  channelId?: string;
  locked?: boolean;
}

export class JoinScreen {
  readonly element = document.createElement('div');
  private readonly nameInput = document.createElement('input');
  private readonly button = document.createElement('button');
  private readonly error = document.createElement('p');
  private readonly choices = document.createElement('div');
  private selectedSkinId = storedSkinId();

  constructor(
    private readonly onJoin: (options: JoinOptions) => Promise<void>,
    private readonly identity?: JoinIdentity
  ) {
    this.element.className = 'join-screen';
    this.nameInput.id = 'display-name';
    this.nameInput.maxLength = 24;
    this.nameInput.placeholder = 'Enter your name';
    this.nameInput.value = identity?.displayName ?? localStorage.getItem('jinshi-snake-name') ?? '';
    this.nameInput.disabled = identity?.locked ?? false;
    this.button.className = 'primary';
    this.button.textContent = 'Enter the arena';
    this.error.className = 'join-error';

    this.choices.className = 'skin-track';
    this.renderChoices();

    const card = document.createElement('div');
    card.className = 'join-card';
    card.innerHTML =
      '<div class="logo-mark" aria-hidden="true"><svg viewBox="0 0 64 64"><path d="M18 18c7-8 22-7 24 4 2 10-11 10-12 2-1-6 8-9 14-4 7 7 4 23-8 26-12 3-25-6-20-17 4-9 18-9 25-3"/><circle cx="44" cy="18" r="2.5"/></svg></div><h1>Jinshi Snake</h1><p class="tagline">Grow. Boost. Outcoil everyone.</p>';
    const label = document.createElement('label');
    label.className = 'field';
    label.htmlFor = this.nameInput.id;
    const labelText = document.createElement('span');
    labelText.textContent = 'Display name';
    label.append(labelText);
    label.append(this.nameInput);
    const skinLabel = document.createElement('p');
    skinLabel.className = 'skin-label';
    skinLabel.textContent = 'Choose your skin';
    const carousel = document.createElement('div');
    carousel.className = 'skin-carousel';
    carousel.tabIndex = 0;
    carousel.setAttribute('aria-label', 'Snake skin carousel');
    const previous = carouselButton('previous', '‹');
    const next = carouselButton('next', '›');
    previous.addEventListener('click', () => this.moveSelection(-1));
    next.addEventListener('click', () => this.moveSelection(1));
    carousel.addEventListener('keydown', (event) => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      event.preventDefault();
      this.moveSelection(event.key === 'ArrowLeft' ? -1 : 1);
    });
    carousel.append(previous, this.choices, next);
    card.append(label, skinLabel, carousel, this.button, this.error);
    const hint = document.createElement('p');
    hint.className = 'controls-hint';
    hint.textContent = 'Move the mouse to steer • Hold Space or click to boost';
    this.element.append(card, hint);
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

  private moveSelection(offset: number): void {
    const current = SNAKE_SKINS.findIndex((skin) => skin.id === this.selectedSkinId);
    const index = (current + offset + SNAKE_SKINS.length) % SNAKE_SKINS.length;
    this.selectedSkinId = SNAKE_SKINS[index]?.id ?? DEFAULT_SNAKE_SKIN_ID;
    this.renderChoices();
  }

  private renderChoices(): void {
    const current = Math.max(
      0,
      SNAKE_SKINS.findIndex((skin) => skin.id === this.selectedSkinId)
    );
    const rendered: HTMLElement[] = [];
    for (const offset of [-2, -1, 0, 1, 2]) {
      const index = (current + offset + SNAKE_SKINS.length) % SNAKE_SKINS.length;
      const skin = SNAKE_SKINS[index];
      if (!skin) continue;
      const choice = document.createElement('button');
      choice.type = 'button';
      choice.className = `skin-choice ${offset === 0 ? 'selected' : Math.abs(offset) === 1 ? 'near' : 'far'}`;
      choice.title = skin.name;
      choice.setAttribute('aria-label', `Choose ${skin.name} skin`);
      choice.setAttribute('aria-pressed', String(offset === 0));
      const canvas = document.createElement('canvas');
      canvas.width = 220;
      canvas.height = 150;
      drawSkinPreview(canvas, skin);
      const name = document.createElement('span');
      name.textContent = skin.name;
      choice.append(canvas, name);
      choice.addEventListener('click', () => {
        this.selectedSkinId = skin.id;
        this.renderChoices();
      });
      rendered.push(choice);
    }
    this.choices.replaceChildren(...rendered);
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
    const playerId = this.identity?.playerId ?? getPlayerId();
    if (!this.identity?.locked) localStorage.setItem('jinshi-snake-name', displayName);
    localStorage.setItem(SKIN_STORAGE_KEY, this.selectedSkinId);
    try {
      await this.onJoin({
        playerId,
        displayName,
        skinId: this.selectedSkinId,
        ...(this.identity?.guildId ? { guildId: this.identity.guildId } : {}),
        ...(this.identity?.channelId ? { channelId: this.identity.channelId } : {})
      });
      this.hide();
    } catch (error) {
      this.error.textContent = error instanceof Error ? error.message : 'Could not join the arena.';
      this.button.disabled = false;
      this.button.textContent = 'Enter the arena';
    }
  }
}

function carouselButton(direction: 'previous' | 'next', symbol: string): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = `carousel-arrow ${direction}`;
  button.textContent = symbol;
  button.setAttribute('aria-label', `${direction === 'previous' ? 'Previous' : 'Next'} skin`);
  return button;
}

function storedSkinId(): string {
  const stored = localStorage.getItem(SKIN_STORAGE_KEY);
  return isSnakeSkinId(stored) ? stored : DEFAULT_SNAKE_SKIN_ID;
}

function drawSkinPreview(canvas: HTMLCanvasElement, skin: SnakeSkinDefinition): void {
  const context = canvas.getContext('2d');
  if (!context) return;
  const points = Array.from({ length: 34 }, (_, index) => {
    const progress = index / 33;
    return {
      x: 24 + progress * 170,
      y: 77 + Math.sin(progress * Math.PI * 2.35 + 0.55) * 36 * (0.82 + progress * 0.18)
    };
  });
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.lineCap = 'round';
  context.lineJoin = 'round';
  context.save();
  context.shadowColor = colorHex(skin.glowColor);
  context.shadowBlur = 18;
  context.strokeStyle = colorHex(skin.glowColor);
  context.globalAlpha = 0.24;
  context.lineWidth = 27;
  context.beginPath();
  context.moveTo(points[0]!.x, points[0]!.y);
  for (const point of points.slice(1)) context.lineTo(point.x, point.y);
  context.stroke();
  context.restore();

  context.strokeStyle = 'rgba(0, 0, 0, 0.48)';
  context.lineWidth = 23;
  context.beginPath();
  context.moveTo(points[0]!.x + 2, points[0]!.y + 4);
  for (const point of points.slice(1)) context.lineTo(point.x + 2, point.y + 4);
  context.stroke();

  let travelled = 0;
  for (let index = 0; index < points.length - 1; index += 1) {
    const start = points[index]!;
    const end = points[index + 1]!;
    const length = Math.hypot(end.x - start.x, end.y - start.y);
    context.strokeStyle = colorHex(skinColorAtDistance(skin, travelled + length / 2));
    context.lineWidth = 19;
    context.beginPath();
    context.moveTo(start.x, start.y);
    context.lineTo(end.x, end.y);
    context.stroke();
    travelled += length;
  }

  const head = points.at(-1)!;
  context.save();
  context.shadowColor = colorHex(skin.glowColor);
  context.shadowBlur = 14;
  context.fillStyle = colorHex(skin.headColor);
  context.beginPath();
  context.arc(head.x, head.y, 9.5, 0, Math.PI * 2);
  context.fill();
  context.restore();
  for (const offset of [-3.2, 3.2]) {
    context.fillStyle = '#ffffff';
    context.beginPath();
    context.arc(head.x + 5, head.y + offset, 2.4, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#07101f';
    context.beginPath();
    context.arc(head.x + 5.8, head.y + offset, 1.05, 0, Math.PI * 2);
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
