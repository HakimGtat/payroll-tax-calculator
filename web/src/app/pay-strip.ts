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
    const height = small ? 170 : 240;
    const gap = small ? 4 : 10;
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
        joined: `translateX(${start}px)`,
        apart: `translateX(${start + i * gap}px)`,
      };
      start += width;
      return piece;
    });

    const radius = height * 0.34;
    const net = pieces[0];
    return {
      full,
      height,
      pieces,
      rosette: { x: Math.max(net.width - height * 0.5, net.width / 2), y: height / 2, radius },
      flower: rosette(0, 0, radius, 12, small ? 10 : 14),
      weave: waveBand(full, height / 2, height * 0.62, {
        lines: small ? 14 : 22, wavelength: height * 2.2, swell: height * 3.1, spread: 1.9,
      }),
    };
  });
}
