import type { WorkSchedule } from '@fluxion/insight';
import { useState, type KeyboardEvent } from 'react';
import { isDate, withHoliday, withoutHoliday } from '#src/dashboard-settings.ts';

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

export function Holidays({ schedule, onChange }: HolidaysProps) {
  return (
    <fieldset className="field">
      <legend className="label">Holidays</legend>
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
