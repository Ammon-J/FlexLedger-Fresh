# FlexLedger

FlexLedger helps delivery drivers keep track of delivery blocks, mileage, and
fuel costs. It is built with [Fresh](https://fresh.deno.dev/), Preact, and Deno.

## Project structure

```text
assets/              Stylesheets loaded by the client entry point
components/          Shared, reusable UI components
islands/             Interactive Preact components hydrated in the browser
lib/                 Authentication, database, JWT, and session helpers
routes/              File-system routes and API handlers
  api/               API endpoints
  blocks/            Delivery-block pages
static/              Static files served as-is
client.ts            Client entry point; imports the application styles
main.ts              Fresh app setup, middleware, and file-system routes
utils.ts             Shared Fresh route and state definitions
vite.config.ts       Vite configuration with the Fresh plugin
deno.json            Deno tasks, imports, and compiler options
```

Fresh uses the files in `routes/` to define application URLs. Page and layout
files that contain JSX use the `.tsx` extension; API handlers without JSX can
use `.ts`. For example, `routes/index.tsx` serves `/`, while
`routes/api/blocks.ts` handles the blocks API.

## Components and islands

Put reusable UI that does not need browser-side interactivity in `components/`.
Use an island from `islands/` when a part of the page needs client-side
behavior, such as handling form input or responding to user actions. Islands are
Preact components rendered with the page and hydrated in the browser, so their
interactivity is scoped to the components that need it.

Import and render an island from a route like any other component:

```tsx
import { define } from "../../utils.ts";
import BlockForm from "../../islands/BlockForm.tsx";

export default define.page(function NewBlock() {
  return <BlockForm />;
});
```

Use `.tsx` for components and islands that contain JSX. Keep server-side route
logic and API handlers in the route files; put shared server-side helpers in
`lib/`.

## Development

Install [Deno](https://docs.deno.com/runtime/getting_started/installation/),
then run these commands from the project directory:

| Command           | Action                                         |
| ----------------- | ---------------------------------------------- |
| `deno task dev`   | Start the Vite development server              |
| `deno task check` | Format-check, lint, and type-check the project |
| `deno task build` | Build the production site                      |
| `deno task start` | Serve the production build                     |
