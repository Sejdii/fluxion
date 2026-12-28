import type { HolidayPlaceUseCases } from '#src/domain/index.ts';
import type { HttpRoutes } from '#src/http/routes.ts';

export function holidayPlaceRoutes(holidayPlaces: HolidayPlaceUseCases): HttpRoutes {
  return (app) => {
    app.get('/api/holiday-countries', (context) => context.json({ countries: holidayPlaces.countries() }));
    app.get('/api/holiday-countries/:country/regions', (context) =>
      context.json({ regions: holidayPlaces.regionsOf(context.req.param('country')) }),
    );
  };
}
