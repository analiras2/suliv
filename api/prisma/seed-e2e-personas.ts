import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PrismaClient } from '@prisma/client';

interface Persona {
  key: string;
  id: string;
  email?: string;
  username: string;
  onboarded: boolean;
  nameless?: boolean;
  allergens?: string[];
}

const PERSONAS_FILE = join(__dirname, 'e2e-personas.json');
const AUTHOR_RECIPES = [
  { slug: 'salada-de-quinoa-da-autora', title: 'Salada de quinoa da autora', favoritedByFans: false },
  { slug: 'torta-salgada-da-autora', title: 'Torta salgada da autora', favoritedByFans: true },
] as const;
const AUTHOR_RECIPE_SERVINGS = 2;
const AUTHOR_RECIPE_PREP_MINUTES = 20;
const AUTHOR_STEP_DESCRIPTION = 'Misture tudo e sirva.';
const AUTHOR_RECIPE_COVER_URL = 'https://images.unsplash.com/photo-1490645935967-10de6ba17061';

export function loadPersonas(): Persona[] {
  const parsed = JSON.parse(readFileSync(PERSONAS_FILE, 'utf8')) as { personas: Persona[] };
  return parsed.personas;
}

async function seedAuthorRecipes(prisma: PrismaClient, authorId: string, fanIds: string[]) {
  const category = await prisma.category.findFirstOrThrow();
  for (const recipeSeed of AUTHOR_RECIPES) {
    const data = {
      title: recipeSeed.title,
      description: `${recipeSeed.title} para os testes E2E.`,
      authorId,
      categoryId: category.id,
      prepTimeMinutes: AUTHOR_RECIPE_PREP_MINUTES,
      timeBucket: 'quinze_30' as const,
      servings: AUTHOR_RECIPE_SERVINGS,
      coverImageUrl: AUTHOR_RECIPE_COVER_URL,
      difficulty: 'iniciante' as const,
      dietPreference: 'vegano' as const,
      status: 'aprovada' as const,
      approvedAt: new Date(),
    };
    const recipe = await prisma.recipe.upsert({
      where: { slug: recipeSeed.slug },
      update: data,
      create: { slug: recipeSeed.slug, ...data },
    });
    await prisma.recipeIngredient.upsert({
      where: { recipeId_order: { recipeId: recipe.id, order: 1 } },
      update: {},
      create: { recipeId: recipe.id, order: 1, name: 'Quinoa', quantity: 100, unit: 'g' },
    });
    await prisma.recipeStep.upsert({
      where: { recipeId_order: { recipeId: recipe.id, order: 1 } },
      update: {},
      create: { recipeId: recipe.id, order: 1, description: AUTHOR_STEP_DESCRIPTION },
    });
    if (!recipeSeed.favoritedByFans) continue;
    for (const userId of fanIds) {
      await prisma.favorite.upsert({
        where: { userId_recipeId: { userId, recipeId: recipe.id } },
        update: {},
        create: { userId, recipeId: recipe.id },
      });
    }
  }
}

/** Seeds the fixed users the Maestro suite signs in as (see docs/10-e2e-test-plan.md). */
export async function seedE2ePersonas(prisma: PrismaClient, termsVersion: string): Promise<void> {
  const personas = loadPersonas();
  const now = new Date();
  for (const persona of personas) {
    const profile = persona.onboarded
      ? {
          dietPreference: 'vegano' as const,
          cookingLevel: 'iniciante' as const,
          cookingFrequency: 'algumas_vezes_semana' as const,
          onboardingCompletedAt: now,
          termsVersionAccepted: termsVersion,
          termsAcceptedAt: now,
        }
      : {};
    await prisma.user.upsert({
      where: { id: persona.id },
      // Update resets everything a flow can change, so the seed doubles as the per-flow reset.
      update: {
        status: 'active',
        email: persona.email ?? `${persona.username}@e2e.local`,
        username: persona.username,
        name: persona.nameless ? null : persona.username,
        usernameUpdatedAt: null,
        avatarUrl: null,
        dietPreference: null,
        cookingLevel: null,
        cookingFrequency: null,
        onboardingCompletedAt: null,
        termsVersionAccepted: null,
        termsAcceptedAt: null,
        ...profile,
      },
      create: {
        id: persona.id,
        email: persona.email ?? `${persona.username}@e2e.local`,
        username: persona.username,
        name: persona.nameless ? null : persona.username,
        ...profile,
      },
    });
  }
  for (const persona of personas) {
    for (const allergenName of persona.allergens ?? []) {
      const allergen = await prisma.allergen.findUniqueOrThrow({ where: { name: allergenName } });
      await prisma.userAllergy.upsert({
        where: { userId_allergenId: { userId: persona.id, allergenId: allergen.id } },
        update: {},
        create: { userId: persona.id, allergenId: allergen.id },
      });
    }
  }
  const authorId = personas.find((persona) => persona.key === 'SEEDED_AUTHOR')?.id;
  const fanIds = personas.filter((persona) => persona.key.startsWith('FAN_')).map((persona) => persona.id);
  if (authorId) await seedAuthorRecipes(prisma, authorId, fanIds);
}
