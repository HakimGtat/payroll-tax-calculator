import { Component, DestroyRef, ElementRef, afterNextRender, computed, inject, input, model, signal } from '@angular/core';

export interface Slice {
  key: string;
  name: string;
  amount: number;
  share: number;
}

export const HOURS_A_DAY = 8;

/**
 * One pay drawn as the workdays that earn it. Each window is a day and each slat is an hour.
 * The blinds come down for the hours that pay the deductions, and the open windows are take-home pay.
 */
@Component({
  selector: 'app-pay-windows',
  templateUrl: './pay-windows.html',
  styleUrl: './pay-windows.css',
})
export class PayWindows {
  readonly deductions = input.required<Slice[]>();
  /** Workdays in this pay. Not always whole: twice a month is about 10.8 days. */
  readonly days = input.required<number>();
  readonly active = model<string | null>(null);

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly width = signal(1120);
  protected readonly lowered = signal(false);

  constructor() {
    const destroy = inject(DestroyRef);
    afterNextRender(() => {
      const observer = new ResizeObserver(([entry]) => this.width.set(Math.round(entry.contentRect.width)));
      observer.observe(this.host.nativeElement);
      const timer = setTimeout(() => this.lowered.set(true), 250);
      destroy.onDestroy(() => {
        observer.disconnect();
        clearTimeout(timer);
      });
    });
  }

  /** The hours of the pay period that each deduction uses up, one after the other. */
  private readonly spans = computed(() => {
    const hours = this.days() * HOURS_A_DAY;
    let from = 0;
    return this.deductions().map((slice) => {
      const span = { key: slice.key, from, to: from + slice.share * hours };
      from = span.to;
      return span;
    });
  });

  protected readonly drawing = computed(() => {
    const full = this.width();
    const days = this.days();
    const count = Math.ceil(days - 1e-9);
    const narrow = full < 720;
    const columns = narrow ? 5 : count;
    const rows = Math.ceil(count / columns);
    const gap = narrow ? 8 : count > 12 ? 8 : 14;
    const weekGap = narrow ? 0 : gap * 1.5;
    const weeks = Math.ceil(columns / 5);
    const paneWidth = (full - (columns - 1) * gap - (weeks - 1) * weekGap) / columns;
    const paneHeight = narrow ? (rows > 2 ? 92 : 168) : 300;
    const rowHeight = paneHeight + 38;
    const names = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];

    const panes = Array.from({ length: count }, (_, day) => {
      const column = day % columns;
      const start = day * HOURS_A_DAY;
      const hour = paneHeight / HOURS_A_DAY;
      return {
        day,
        x: column * (paneWidth + gap) + (narrow ? 0 : Math.floor(column / 5) * weekGap),
        y: Math.floor(day / columns) * rowHeight,
        // The last window is narrower when the pay ends partway through a day.
        width: paneWidth * Math.min(1, days - day),
        label: count <= 10 ? names[day % 5] : `${day + 1}`,
        blinds: this.spans()
          .map((span) => ({
            key: span.key,
            top: Math.max(0, span.from - start) * hour,
            bottom: Math.min(HOURS_A_DAY, span.to - start) * hour,
          }))
          .filter((blind) => blind.bottom > blind.top)
          .map((blind) => ({ key: blind.key, y: blind.top, height: blind.bottom - blind.top })),
      };
    });

    // One sun, in the middle of a window so that no frame cuts it in half.
    const sunny = panes[Math.min(count - 1, Math.floor(columns * 0.68))];

    return {
      full,
      sun: {
        x: sunny.x + sunny.width / 2,
        y: paneHeight * 0.24,
        r: Math.min(paneHeight * 0.1, sunny.width * 0.3),
      },
      frame: count > 12 || narrow ? 3 : 5,
      height: rows * rowHeight,
      paneHeight,
      // Lines between the slats, one for each hour.
      slats: Array.from({ length: HOURS_A_DAY - 1 }, (_, i) => ((i + 1) * paneHeight) / HOURS_A_DAY),
      rows: Array.from({ length: rows }, (_, i) => i * rowHeight),
      panes: panes.map((pane) => {
        const last = pane.blinds.at(-1);
        return { ...pane, drop: last ? last.y + last.height : 0 };
      }),
    };
  });

  /** The view is drawn once, 1200 wide, and stretched along the wall. */
  protected readonly far = 'M0 150C120 105 230 118 340 148S560 190 700 146S960 96 1200 150V210H0Z';
  protected readonly near = 'M0 236C140 214 260 226 420 246S760 268 900 240S1100 214 1200 232V300H0Z';
}
