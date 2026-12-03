# CVision

Análisis inteligente de CVs IT con IA. Dos modos:

- **Candidato**: subí tu CV (o pegá el texto), elegí el puesto al que apuntás y, opcionalmente, pegá el aviso. Obtenés match con el puesto, checklist de requisitos, filtro ATS con keywords presentes/faltantes, calidad del CV por dimensión, mejoras priorizadas (con checklist de progreso), reescrituras de tus viñetas listas para copiar y un plan de crecimiento.
- **Reclutador**: subí 1 CV para evaluarlo o 2-15 para rankearlos contra la búsqueda. Progreso en vivo por CV, tabla comparativa ordenable, red flags, preguntas de entrevista y exportación a CSV.

Los análisis se guardan en un historial local del navegador y se pueden exportar a PDF.

## Cómo se logran resultados confiables

- **Señales objetivas sin IA** (`lib/signals.ts`): contacto, secciones estándar, largo, logros cuantificados y legibilidad del texto. Se combinan con el juicio del modelo para el score ATS y se le pasan como contexto para que no las contradiga.
- **Prompt con rúbrica** y fecha actual (para calcular bien los años de experiencia), con reglas anti-alucinación y un checklist de autoverificación.
- **Validaciones posteriores** (`lib/llm.ts`): las keywords se verifican contra el texto real, las reescrituras deben citar el CV, los porcentajes inventados se reemplazan por `[X%]`, se descartan consejos que contradicen las señales y el % de match se ancla al % de requisitos cumplidos.
- **Resiliencia**: rotación automática entre modelos de Groq cuando uno se queda sin cupo (rate limit) o deja de existir, reintentos ante JSON inválido y reintento cuando el modelo extrae muy pocos requisitos.

## Tech stack

- Next.js 14 (App Router) + TypeScript
- Tailwind CSS v3 + Framer Motion + lucide-react
- Groq (`openai/gpt-oss-120b` por defecto, con respaldo en otros modelos)
- pdf-parse y mammoth para extraer texto de PDF y DOCX

## Instalación

```bash
npm install
cp .env.example .env.local   # completá GROQ_API_KEY
npm run dev
```

Abrí [http://localhost:3000](http://localhost:3000).

### Variables de entorno

| Variable | Requerida | Descripción |
| --- | --- | --- |
| `GROQ_API_KEY` | Sí | Key gratuita en [console.groq.com/keys](https://console.groq.com/keys) |
| `GROQ_MODEL` | No | Modelo principal (default `openai/gpt-oss-120b`). Si no está disponible se usa un respaldo. |

> En el plan gratuito de Groq cada modelo tiene un límite de tokens por minuto. La app reparte la carga entre modelos y, en el ranking, reintenta automáticamente los CVs que quedan esperando cupo.

## Deploy en Vercel

El proyecto está conectado al repo de GitHub: cada push a `main` se deploya automáticamente a producción y cada push a otra rama genera un deploy de preview.

Para un proyecto nuevo, importá el repo en Vercel (o corré `vercel` y después `vercel git connect`) y configurá `GROQ_API_KEY` en Project → Settings → Environment Variables.

## Estructura

```
app/
├── page.tsx              # Formulario (candidato / reclutador), progreso y orquestación del ranking
├── results/page.tsx      # Resultado individual (lee del historial local por ?id=)
├── ranking/page.tsx      # Ranking comparativo, CSV y detalle por candidato
└── api/analyze/route.ts  # POST: archivo o texto → extracción → LLM → JSON validado
components/               # Secciones del análisis, zonas de carga, vistas de progreso
lib/
├── llm.ts                # Prompt, llamada a Groq con rotación de modelos y validación
├── signals.ts            # Señales ATS determinísticas
├── extract.ts            # PDF / DOCX / TXT / texto pegado → texto normalizado
├── score.ts              # Scores, tonos y helpers compartidos
├── storage.ts            # Historial y ranking en localStorage
└── types.ts              # Tipos compartidos
```

## Notas

- Máximo 5MB por archivo. Los PDF escaneados (imagen) no tienen texto: usá la opción "Pegar texto".
- El CV se envía a la IA solo para generar el análisis; no se almacena en ningún servidor.
