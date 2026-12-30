import { Component, ElementRef, afterNextRender, computed, inject, input, model, signal, DestroyRef } from '@angular/core';
import { perforated, rosette, waveBand } from './guilloche';

export interface Slice {
  key: string;
  name: string;
  amount: number;
  share: number;
}

/** The whole pay drawn as one printed strip, cut to scale into its parts. */
@Component({
  selector: 'app-pay-strip',
  templateUrl: './pay-strip.html',
  styleUrl: './pay-strip.css',
})
export class PayStrip {
  /** The first slice is the take-home pay. The rest are the deductions. */
  readonly slices = input.required<Slice[]>();
  readonly active = model<string | null>(null);

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly width = signal(1000);
  protected readonly separated = signal(false);

  constructor() {
    const destroy = inject(DestroyRef);
    afterNextRender(() => {
      const observer = new ResizeObserver(([entry]) => this.width.set(Math.round(entry.contentRect.width)));
      observer.observe(this.host.nativeElement);
      const timer = setTimeout(() => this.separated.set(true), 350);
      destroy.onDestroy(() => {
        observer.disconnect();
        clearTimeout(timer);
      });
    });
  }

  protected readonly drawing = computed(() => {
    const full = this.width();
    const small = full < 640;
    const height = small ? 190 : 300;
    const gap = small ? 5 : 12;
    const drop = small ? 5 : 9;
    const tilt = small ? 0.7 : 1.1;
    const slices = this.slices().filter((slice) => slice.amount > 0);
    const cuts = slices.length - 1;
    const paper = full - cuts * gap;

    let start = 0;
    const pieces = slices.map((slice, i) => {
      const width = paper * slice.share;
      const piece = {
        ...slice,
        width,
        start,
        outline: perforated(width, height),
        joined: `translate(${start}px, 0px)`,
        apart: `translate(${start + i * gap}px, ${i * drop}px) rotate(${i * tilt}deg)`,
      };
      start += width;
      return piece;
    });

    const radius = height * 0.4;
    const net = pieces[0];
    return {
      full,
      total: height + cuts * drop + 14,
      height,
      small,
      pieces,
      rosette: { x: Math.max(net.width - radius * 1.35, net.width / 2), y: height / 2, radius },
      flower: rosette(0, 0, radius, 12, small ? 12 : 18),
      heart: rosette(0, 0, radius * 0.66, 9, small ? 8 : 12),
      weave:
        waveBand(full, height / 2, height * 0.74, {
          lines: small ? 16 : 26, wavelength: height * 1.5, swell: height * 2.1, spread: 2.1,
        }) +
        waveBand(full, height / 2, height * 0.7, {
          lines: small ? 12 : 20, wavelength: height * 0.95, swell: height * 2.9, spread: -1.7,
        }),
      border:
        waveBand(full, height * 0.075, height * 0.09, { lines: 6, wavelength: 52, swell: 1e9, spread: 6.28 }) +
        waveBand(full, height * 0.925, height * 0.09, { lines: 6, wavelength: 52, swell: 1e9, spread: 6.28 }),
    };
  });
}
