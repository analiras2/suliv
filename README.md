# Suliv

**Comer melhor, sem complicar.**

Suliv é um produto plant-based pensado para a vida real: em vez de só ensinar ou inspirar, ele acompanha a execução — receitas possíveis, passo a passo na cozinha e escolhas progressivas, sem culpa e sem perfeição.

> Viver de forma mais sustentável, todos os dias — sem complicar. Não é sobre perfeição, é sobre progresso possível.

## O produto

- **Receitas plant-based práticas**, com importação e curadoria de conteúdo
- **Execução guiada**, para transformar intenção em prática no dia a dia
- **Catálogo de termos alergênicos**, para escolhas mais seguras e conscientes
- Experiência acolhedora e clara, sem tom de dieta ou julgamento

## Arquitetura

Monorepo TypeScript com três frentes:

| Pasta | O que é |
| --- | --- |
| `app/` | Aplicativo mobile |
| `api/` | API do produto |
| `admin/` | Painel administrativo |
| `packages/` | Pacotes compartilhados (ex.: contrato de erros) |
| `docs/` | Marca, PRD, TDD, contrato de dados e catálogo de features |

Qualidade e processo: Husky + lint-staged nos commits, workflows de CI em `.github/workflows`, plano de testes E2E e contrato de erros versionado — tudo documentado em `docs/`.

## Documentação

A documentação de produto e engenharia vive em [`docs/`](docs/):

- [Marca](docs/01-marca.md) — essência, posicionamento e tom de voz
- [PRD](docs/02-prd.md) — requisitos do produto
- [TDD](docs/03-tdd.md) — desenho técnico
- [Contrato de dados](docs/04-data-contract-schema-spec.md)
- [Catálogo de features](docs/06-features-catalog.md)
- [Plano de testes E2E](docs/10-e2e-test-plan.md)

## Status

Projeto em desenvolvimento ativo.
