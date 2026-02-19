# Make-Style Automation Prototype

## Run

1. Install dependencies: `npm install`
2. Start development server: `npm run dev`
3. Run tests: `npm run test`
4. Build: `npm run build`

## MVP Features

- Make.com-like editor layout: top toolbar, left node palette, center canvas, right inspector
- Drag-and-drop node creation from palette (`Trigger`, `Integration`, `Router`, `Filter`, `HTTP`, `CRM`)
- Node-to-node connections with smooth edges
- Node move, select, and delete behavior
- Integration node transformation flow from integration list
- Integration flow: select integration -> login -> endpoint run -> external datasource mapping
- Added `Logo Tiger` sample integration with accounting endpoints
- CRM node step flow: tenant -> app -> datasource -> fields
- CRM external datasource flow: live refresh and row preview when external datasource selected
- Right-click node menu with single-node `Run`
- Canvas run bar with sequential full automation run
- Run status badge on nodes (`running` / green check for success)
- Top toolbar `External Datasource` menu with connected datasource popup
- Desktop-only editing guard for viewports under 1024px
- Runtime-only state (refresh resets graph)

## Notes

- CRM catalog (tenants/apps/datasources/fields snapshot) is seeded from `/Users/ozgur/Documents/New project/src/features/editor/model/tenantDataSources.ts`.
