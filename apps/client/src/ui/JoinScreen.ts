import { SNAKE_COLORS, type JoinOptions } from '@jinshi-snake/shared';

export class JoinScreen {
  readonly element = document.createElement('div');
  private readonly nameInput = document.createElement('input');
  private readonly button = document.createElement('button');
  private readonly error = document.createElement('p');
  private selectedColor: number = SNAKE_COLORS[0] ?? 0x62e6ff;

  constructor(private readonly onJoin: (options: JoinOptions) => Promise<void>) {
    this.element.className = 'join-screen';
    this.nameInput.maxLength = 24;
    this.nameInput.placeholder = 'Your name';
    this.nameInput.value = localStorage.getItem('jinshi-snake-name') ?? '';
    this.button.className = 'primary';
    this.button.textContent = 'Enter the arena';
    this.error.className = 'join-error';

    const choices = document.createElement('div');
    choices.className = 'color-row';
    SNAKE_COLORS.slice(0, 8).forEach((color, index) => {
      const choice = document.createElement('button');
      choice.className = `color-choice${index === 0 ? ' selected' : ''}`;
      choice.style.background = `#${color.toString(16).padStart(6, '0')}`;
      choice.title = 'Choose snake colour';
      choice.addEventListener('click', () => {
        choices.querySelector('.selected')?.classList.remove('selected');
        choice.classList.add('selected');
        this.selectedColor = color;
      });
      choices.append(choice);
    });

    const card = document.createElement('div');
    card.className = 'join-card';
    card.innerHTML =
      '<div class="logo-mark">🐍</div><h1>Jinshi Snake</h1><p class="tagline">Grow. Boost. Outcoil everyone.</p>';
    const label = document.createElement('label');
    label.className = 'field';
    label.textContent = 'Display name';
    label.append(this.nameInput);
    card.append(label, choices, this.button, this.error);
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
    try {
      await this.onJoin({ playerId, displayName, color: this.selectedColor });
      this.hide();
    } catch (error) {
      this.error.textContent = error instanceof Error ? error.message : 'Could not join the arena.';
      this.button.disabled = false;
      this.button.textContent = 'Enter the arena';
    }
  }
}

function getPlayerId(): string {
  const stored = localStorage.getItem('jinshi-snake-player-id');
  if (stored) return stored;
  const created = `local_${crypto.randomUUID().replaceAll('-', '')}`;
  localStorage.setItem('jinshi-snake-player-id', created);
  return created;
}
