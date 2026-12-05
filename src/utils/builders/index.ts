import type { BuildResult, ParamValues, ProductTemplate } from '../../types/workshop';
import type { BuildContext } from './common';
import { buildSteelChannel, buildSteelLeaf } from './steel';
import { buildTextile } from './textile';
import { buildTimberFrame, buildTimberShutter } from './timber';

export type { BuildContext } from './common';

export function buildTemplate(t: ProductTemplate, params: ParamValues, ctx: BuildContext): BuildResult {
  switch (t.geometry) {
    case 'steel-leaf':
      return buildSteelLeaf(t, params, ctx);
    case 'steel-channel':
      return buildSteelChannel(t, params, ctx);
    case 'timber-frame':
      return buildTimberFrame(t, params, ctx);
    case 'timber-shutter':
      return buildTimberShutter(t, params, ctx);
    case 'textile-piece':
      return buildTextile(t, params, ctx);
  }
}
