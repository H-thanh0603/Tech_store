import { defineConfig, globalIgnores } from 'eslint/config'
import nextVitals from 'eslint-config-next/core-web-vitals'
import nextTs from 'eslint-config-next/typescript'

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores([
    '.next/**',
    'out/**',
    'build/**',
    'next-env.d.ts',
    'playwright-diagnostics/**',
    'playwright-report/**',
    'test-results/**',
    '.claude/**',
    '.fast/**',
    '.harness2/**',
    '.impeccable/**',
    '.qoder/**',
    'supabase/.temp/**',
  ]),
  {
    files: ['components/**/*.{ts,tsx}'],
    rules: {
      // UI components must never pull the service_role Supabase client directly.
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: '@/lib/admin/supabase',
              message:
                'UI components must never import getSupabaseAdminClient() (service_role). Call a Server Action or Route Handler instead.',
            },
            {
              name: '@/lib/supabase/service-role',
              message:
                'UI components must never import getSupabaseServiceRoleClient() (service_role). Call a Server Action or Route Handler instead.',
            },
            {
              name: '@/lib/admin/product-actions',
              message: 'Deprecated barrel — import from @/lib/admin/products or @/lib/admin/catalog instead.',
            },
            {
              name: '@/lib/admin/queries',
              message: 'Deprecated barrel — import from @/lib/admin/{catalog,orders,coupons,customers,dashboard} instead.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['app/**/*.{ts,tsx}', 'lib/**/*.{ts,tsx}'],
    ignores: ['lib/admin/product-actions.ts', 'lib/admin/queries.ts'],
    rules: {
      // Enforce subdomain barrels instead of deprecated top-level admin shims.
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: '@/lib/admin/product-actions',
              message: 'Deprecated barrel — import from @/lib/admin/products or @/lib/admin/catalog instead.',
            },
            {
              name: '@/lib/admin/queries',
              message: 'Deprecated barrel — import from @/lib/admin/{catalog,orders,coupons,customers,dashboard} instead.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['lib/assistant/*.{ts,tsx}'],
    rules: {
      // Shopping assistant boundary (intentionally excludes lib/assistant/merchant/**
      // which is staff-only): may call @/lib/admin/supabase for server-only
      // RPCs (rate-limit, memory, activity log), never admin auth/mutations/queries.
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: '^(?:@/lib/|(?:\\.{1,2}/)+(?:lib/)?)admin(?!/supabase(?:\\.ts)?$)(?:/|$)',
              message:
                'Shopping assistant must not import admin domain/auth/mutation modules; only @/lib/admin/supabase is permitted for server RPC plumbing.',
            },
          ],
        },
      ],
    },
  },
  {
    files: [
      'app/(storefront)/**/*.{ts,tsx}',
      'components/commerce/**/*.{ts,tsx}',
      'components/assistant/**/*.{ts,tsx}',
      'components/layout/**/*.{ts,tsx}',
      'components/home/**/*.{ts,tsx}',
      'components/ui/**/*.{ts,tsx}',
      'lib/catalog/**/*.{ts,tsx}',
      'lib/content/**/*.{ts,tsx}',
      'lib/customer/**/*.{ts,tsx}',
      'lib/seo/**/*.{ts,tsx}',
      'lib/supabase/**/*.{ts,tsx}',
      'lib/commerce/validation.ts',
      'lib/commerce/types.ts',
      'lib/commerce/money.ts',
    ],
    rules: {
      // Domain boundary: storefront/public code must never pull admin kernel
      // (service_role client, staff guards).
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: '^(?:@/lib/|(?:\\.{1,2}/)+(?:lib/)?)admin(?:/|$)',
              message:
                'Storefront/public code must not import @/lib/admin/* (service_role / staff-only). Use @/lib/catalog|commerce|content|supabase instead.',
            },
          ],
        },
      ],
    },
  },
  {
    files: [
      'app/(storefront)/**/*.{ts,tsx}',
      'components/**/*.{ts,tsx}',
      'lib/catalog/**/*.{ts,tsx}',
      'lib/content/**/*.{ts,tsx}',
      'lib/customer/**/*.{ts,tsx}',
      'lib/seo/**/*.{ts,tsx}',
      'lib/supabase/**/*.{ts,tsx}',
      'lib/commerce/validation.ts',
      'lib/commerce/types.ts',
      'lib/commerce/money.ts',
    ],
    ignores: [
      'lib/supabase/service-role.ts',
      'lib/customer/auth-actions.ts',
      'lib/customer/data-actions.ts',
    ],
    rules: {
      // Service-role client is restricted to explicit server-action callers
      // that invoke service_role-only RPCs (rate limiting, GDPR account delete).
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: '^(?:@/lib/supabase/|(?:\\.{1,2}/)+(?:lib/supabase/)?)service-role(?:\\.ts)?$',
              message:
                'Storefront/UI code must not import @/lib/supabase/service-role (bypasses RLS). Add an explicit allowlist entry only for reviewed Server Actions/Route Handlers.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['app/**/*.{ts,tsx}', 'lib/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector:
            "CallExpression[callee.property.name='or'][arguments.0.callee.property.name='literal'][arguments.0.arguments.0.value='']:has(MemberExpression[property.name='coerce'])",
          message:
            "Never chain z.coerce.number() with .or(z.literal('')) — blank strings coerce to 0 first. Use optionalBlankNumber() from @/lib/validation/form-helpers.",
        },
      ],
    },
  },
  {
    files: [
      'lib/commerce/**/*.{ts,tsx}',
      'lib/customer/**/*.{ts,tsx}',
      'lib/admin/**/*.{ts,tsx}',
      'lib/supabase/**/*.{ts,tsx}',
      'lib/site.ts',
      'lib/cron.ts',
      'app/api/webhooks/**/*.{ts,tsx}',
    ],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector:
            "CallExpression[callee.property.name='or'][arguments.0.callee.property.name='literal'][arguments.0.arguments.0.value='']:has(MemberExpression[property.name='coerce'])",
          message:
            "Never chain z.coerce.number() with .or(z.literal('')) — blank strings coerce to 0 first. Use optionalBlankNumber() from @/lib/validation/form-helpers.",
        },
        {
          selector: "MemberExpression[object.name='process'][property.name='env']",
          message:
            'Do not read raw process.env directly in core modules. Use @/lib/env/server or @/lib/env/public instead.',
        },
      ],
    },
  },
])
