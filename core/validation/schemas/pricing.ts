import { z } from 'zod'
import { idSchema, localizedTextSchema, schemaRefSchema } from './common.ts'

export const pricingOptionSchema = z.object({
  id: idSchema,
  names: localizedTextSchema,
  buyMultiplier: z.number().positive(),
  sellMultiplier: z.number().positive(),
})

// `single`: one option is chosen (there is a default); `toggle`: a single option that is either on or off
export const pricingGroupSchema = z
  .object({
    id: idSchema,
    names: localizedTextSchema,
    // Short explanation of what the group represents and how it moves prices
    description: localizedTextSchema.optional(),
    // Name from the app icon set (for example `castle`); groups without one show the coin icon
    icon: idSchema.optional(),
    kind: z.enum(['single', 'toggle']),
    default: idSchema.optional(),
    options: z.array(pricingOptionSchema).min(1),
  })
  .superRefine((group, ctx) => {
    const ids = group.options.map((option) => option.id)
    if (new Set(ids).size !== ids.length) ctx.addIssue({ code: 'custom', path: ['options'], message: 'option ids must be unique within a group' })
    if (group.kind === 'toggle') {
      if (group.options.length !== 1) ctx.addIssue({ code: 'custom', path: ['options'], message: 'a toggle group must have exactly one option' })
      if (group.default !== undefined) ctx.addIssue({ code: 'custom', path: ['default'], message: 'a toggle group must not name a default option' })
    } else if (group.default === undefined) {
      ctx.addIssue({ code: 'custom', path: ['default'], message: 'a single group must name a default option' })
    } else if (!ids.includes(group.default)) {
      ctx.addIssue({ code: 'custom', path: ['default'], message: `default "${group.default}" is not one of the group options` })
    }
  })

export const pricingSchema = z.object({
  $schema: schemaRefSchema,
  id: idSchema,
  names: localizedTextSchema,
  groups: z.array(pricingGroupSchema).min(1),
})

export type PricingOption = z.infer<typeof pricingOptionSchema>
export type PricingGroup = z.infer<typeof pricingGroupSchema>
export type PricingFile = z.infer<typeof pricingSchema>
