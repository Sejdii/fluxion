import type { HolidayPlace, WorkSchedule } from '@fluxion/insight';
import { useEffect, useState, type KeyboardEvent } from 'react';
import { countryOf, isDate, withHoliday, withHolidayCountry, withoutHoliday } from '#src/dashboard-settings.ts';
import type { HolidayPlacesShown } from '#src/holiday-places-session.ts';

interface HolidaysProps {
  schedule: WorkSchedule;
  onChange(schedule: WorkSchedule): void;
}

function AddHoliday({ schedule, onChange }: HolidaysProps) {
  const [date, setDate] = useState('');
  const add = () => {
    onChange(withHoliday(schedule, date));
    setDate('');
  };
  const addOnEnter = (event: KeyboardEvent) => {
    if (event.key === 'Enter' && isDate(date)) add();
  };
  return (
    <div className="holiday-add">
      <input
        type="date"
        aria-label="Holiday date"
        value={date}
        onChange={(event) => setDate(event.target.value)}
        onKeyDown={addOnEnter}
      />
      <button type="button" className="chip" aria-label="Add holiday" disabled={!isDate(date)} onClick={add}>
        Add
      </button>
    </div>
  );
}

interface PlaceProps {
  label: string;
  none: string;
  value: string;
  places: HolidayPlace[];
  onPick(code: string): void;
}

function PlaceSelect({ label, none, value, places, onPick }: PlaceProps) {
  const listed = value === '' || places.some(({ code }) => code === value);
  const offered = listed ? places : [{ code: value, name: value }, ...places];
  return (
    <label className="field">
      <span className="label">{label}</span>
      <select value={value} onChange={(event) => onPick(event.target.value)}>
        <option value="">{none}</option>
        {offered.map(({ code, name }) => (
          <option key={code} value={code}>
            {name}
          </option>
        ))}
      </select>
    </label>
  );
}

export interface HolidayPlacesProps {
  places: HolidayPlacesShown;
  onLoadPlaces(country: string | undefined): void;
}

function CountryAndRegion({ schedule, onChange, places, onLoadPlaces }: HolidaysProps & HolidayPlacesProps) {
  const chosen = schedule.holidayCountry ?? '';
  const country = countryOf(chosen);
  const region = chosen === country ? '' : chosen;
  useEffect(() => onLoadPlaces(country || undefined), [country, onLoadPlaces]);
  const regions = places.regions[country] ?? [];
  const pick = (code: string) => onChange(withHolidayCountry(schedule, code));
  return (
    <>
      <PlaceSelect label="Country" none="No public holidays" value={country} places={places.countries} onPick={pick} />
      {regions.length > 0 || region ? (
        <PlaceSelect
          label="Region"
          none="Nationwide only"
          value={region}
          places={regions}
          onPick={(code) => pick(code || country)}
        />
      ) : null}
      {places.error ? <p role="alert">{places.error}</p> : null}
    </>
  );
}

export function Holidays({ schedule, onChange, ...placesProps }: HolidaysProps & HolidayPlacesProps) {
  return (
    <fieldset className="field">
      <legend className="label">Holidays</legend>
      <CountryAndRegion schedule={schedule} onChange={onChange} {...placesProps} />
      <AddHoliday schedule={schedule} onChange={onChange} />
      <ul className="holiday-list">
        {(schedule.holidays ?? []).map((date) => (
          <li key={date} className="chip num">
            {date}
            <button
              type="button"
              className="link-button"
              aria-label={`Remove holiday ${date}`}
              onClick={() => onChange(withoutHoliday(schedule, date))}
            >
              ×
            </button>
          </li>
        ))}
      </ul>
    </fieldset>
  );
}
