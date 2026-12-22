import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { Input } from "../field/Input";
import { Icon } from "../icon/Icon";
import { Select } from "../select/Select";
import {
  earliestReleaseYear,
  latestReleaseYear,
  normalizeReleaseDate,
  releaseDateValue,
  validReleaseDate,
} from "@video-x/contracts/release-date";

const monthNames = [
  "一月",
  "二月",
  "三月",
  "四月",
  "五月",
  "六月",
  "七月",
  "八月",
  "九月",
  "十月",
  "十一月",
  "十二月",
];
const weekdays = ["一", "二", "三", "四", "五", "六", "日"];
const yearOptions = Array.from(
  { length: latestReleaseYear - earliestReleaseYear + 1 },
  (_, index) => {
    const year = String(earliestReleaseYear + index);
    return { value: year, label: year };
  },
);
const monthOptions = monthNames.map((label, index) => ({
  value: String(index),
  label,
}));
const start = Date.UTC(earliestReleaseYear, 0, 1);
const end = Date.UTC(latestReleaseYear, 11, 31);

function atDate(year: number, month: number, day: number) {
  return new Date(Date.UTC(year, month, day));
}

function inMonth(focus: Date, year: number, month: number) {
  const first = atDate(year, month, 1);
  const lastDay = atDate(
    first.getUTCFullYear(),
    first.getUTCMonth() + 1,
    0,
  ).getUTCDate();
  return atDate(
    first.getUTCFullYear(),
    first.getUTCMonth(),
    Math.min(focus.getUTCDate(), lastDay),
  );
}

function todayAsDate() {
  const today = new Date();
  return atDate(today.getFullYear(), today.getMonth(), today.getDate());
}

export function DatePicker({
  value,
  label = "日期",
  hint = "可输入完整年月日，或打开日历选择。",
  required = false,
  disabled = false,
  borderless,
  legacyYear,
  error,
  dataField,
  id: idProp,
  placeholder = "YYYY-MM-DD",
  onChange,
}: {
  value: string;
  label?: string;
  hint?: string;
  required?: boolean;
  disabled?: boolean;
  borderless?: boolean;
  legacyYear?: number | null;
  error?: string;
  dataField?: string;
  id?: string;
  placeholder?: string;
  onChange: (value: string) => void;
}) {
  const generatedId = useId();
  const id = idProp ?? generatedId;
  const [open, setOpen] = useState(false);
  const [cursor, setCursor] = useState(todayAsDate);
  const [align, setAlign] = useState({ up: false, end: false, maxHeight: 336 });
  const root = useRef<HTMLDivElement>(null);
  const calendar = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const focusDay = useRef(false);
  const selected = normalizeReleaseDate(value);
  const cursorValue = releaseDateValue(cursor);
  const year = cursor.getUTCFullYear();
  const month = cursor.getUTCMonth();
  const first = atDate(year, month, 1);
  const offset = (first.getUTCDay() + 6) % 7;
  const today = releaseDateValue(todayAsDate());

  function close(restoreFocus = false) {
    setOpen(false);
    if (restoreFocus) trigger.current?.focus();
  }

  function show() {
    if (open) return close();
    const current = todayAsDate();
    const year =
      legacyYear &&
      legacyYear >= earliestReleaseYear &&
      legacyYear <= latestReleaseYear
        ? legacyYear
        : current.getUTCFullYear();
    setCursor(
      validReleaseDate(selected)
        ? new Date(selected)
        : atDate(year, current.getUTCMonth(), 1),
    );
    focusDay.current = true;
    setOpen(true);
  }

  useLayoutEffect(() => {
    if (!open) return;
    function positionCalendar() {
      const anchor = calendar.current?.parentElement?.getBoundingClientRect();
      if (!anchor) return;
      if (anchor.bottom < 0 || anchor.top > window.innerHeight) {
        setOpen(false);
        return;
      }
      const above = anchor.top - 15;
      const below = window.innerHeight - anchor.bottom - 15;
      const up = below < 336 && above > below;
      const calendarWidth = Math.min(302, window.innerWidth - 44);
      setAlign({
        up,
        end: anchor.left + calendarWidth > window.innerWidth - 12,
        maxHeight: Math.max(1, up ? above : below),
      });
    }
    positionCalendar();
    window.addEventListener("resize", positionCalendar);
    window.addEventListener("scroll", positionCalendar, { passive: true });
    return () => {
      window.removeEventListener("resize", positionCalendar);
      window.removeEventListener("scroll", positionCalendar);
    };
  }, [open]);

  useLayoutEffect(() => {
    if (!open) return;
    const popup = calendar.current;
    const button = popup?.querySelector<HTMLButtonElement>(
      '[data-date="' + cursorValue + '"]',
    );
    if (popup && button) {
      if (focusDay.current) {
        focusDay.current = false;
        button.focus({ preventScroll: true });
      }
      if (document.activeElement !== button) return;
      const area = popup.getBoundingClientRect();
      const day = button.getBoundingClientRect();
      if (day.bottom > area.bottom)
        popup.scrollTop += day.bottom - area.bottom + 6;
      else if (day.top < area.top) popup.scrollTop -= area.top - day.top + 6;
    }
  }, [open, cursorValue, align.maxHeight, align.up]);

  useEffect(() => {
    if (!open) return;
    function outside(event: Event) {
      if (
        !(event.target instanceof Node) ||
        !root.current?.contains(event.target)
      )
        setOpen(false);
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
    };
  }, [open]);

  function move(next: Date, focus = false) {
    if (+next < start || +next > end) return;
    if (+next === +cursor) {
      if (focus)
        calendar.current
          ?.querySelector<HTMLButtonElement>(
            '[data-date="' + cursorValue + '"]',
          )
          ?.focus();
      return;
    }
    focusDay.current = focus;
    setCursor(next);
  }

  function handleGridKey(
    event: KeyboardEvent<HTMLButtonElement>,
    active: Date,
  ) {
    const year = active.getUTCFullYear();
    const month = active.getUTCMonth();
    const key = event.key;
    const day = active.getUTCDate();
    const weekday = (active.getUTCDay() + 6) % 7;
    const offsets: Record<string, number> = {
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowUp: -7,
      ArrowDown: 7,
      Home: -weekday,
      End: 6 - weekday,
    };
    let next: Date;
    if (Object.hasOwn(offsets, key))
      next = atDate(year, month, day + offsets[key]!);
    else if (key === "PageUp" || key === "PageDown") {
      const delta = key === "PageUp" ? -1 : 1;
      next = event.shiftKey
        ? inMonth(active, year + delta, month)
        : inMonth(active, year, month + delta);
    } else return;
    event.preventDefault();
    move(next, true);
  }

  function select(value: string) {
    onChange(value);
    close(true);
  }

  return (
    <div
      className="vx-date"
      ref={root}
      onKeyDown={(event) => {
        if (open && event.key === "Escape" && !event.defaultPrevented) {
          event.stopPropagation();
          event.preventDefault();
          close(true);
        }
      }}
    >
      <label className="vx-field-label" htmlFor={id + "-value"}>
        <span>
          {label}
          {required && (
            <span className="vx-date-required" aria-hidden="true">
              {" "}
              *
            </span>
          )}
        </span>
      </label>
      <div className="vx-date-control">
        <Input
          id={id + "-value"}
          borderless={borderless}
          data-editor-field={dataField}
          aria-label={required ? label + "（必填）" : label}
          required={required}
          disabled={disabled}
          placeholder={placeholder}
          autoComplete="off"
          maxLength={14}
          value={value}
          aria-invalid={error ? true : undefined}
          aria-describedby={id + (error ? "-error" : "-help")}
          onChange={(event) => onChange(event.target.value)}
          onBlur={() => {
            if (selected !== value) onChange(selected);
          }}
          onKeyDown={(event) => {
            if (event.altKey && event.key === "ArrowDown") {
              event.preventDefault();
              show();
            }
          }}
        />
        <button
          ref={trigger}
          className="vx-date-trigger"
          type="button"
          disabled={disabled}
          aria-label={"选择" + label}
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-controls={open ? id + "-calendar" : undefined}
          onClick={show}
        >
          <Icon name="calendar" size={16} />
        </button>
        {open && (
          <div
            className="vx-date-panel vx-glass-menu"
            id={id + "-calendar"}
            role="dialog"
            aria-label={"选择" + label}
            ref={calendar}
            style={{ maxHeight: align.maxHeight }}
            data-up={align.up || undefined}
            data-align-end={align.end || undefined}
          >
            <div className="vx-date-header">
              <button
                type="button"
                aria-label="上个月"
                disabled={year === earliestReleaseYear && month === 0}
                onClick={() => move(inMonth(cursor, year, month - 1))}
              >
                <Icon name="chevronLeft" size={16} />
              </button>
              <Select
                label="年份"
                size="sm"
                options={yearOptions}
                value={String(year)}
                portalContainer={root.current ?? undefined}
                onValueChange={(value) =>
                  move(inMonth(cursor, Number(value), month))
                }
              />
              <Select
                label="月份"
                size="sm"
                options={monthOptions}
                value={String(month)}
                portalContainer={root.current ?? undefined}
                onValueChange={(value) =>
                  move(inMonth(cursor, year, Number(value)))
                }
              />
              <button
                type="button"
                aria-label="下个月"
                disabled={year === latestReleaseYear && month === 11}
                onClick={() => move(inMonth(cursor, year, month + 1))}
              >
                <Icon name="chevronRight" size={16} />
              </button>
            </div>
            <div
              className="vx-date-grid"
              role="grid"
              aria-label={year + "年" + monthNames[month]}
            >
              <div role="row" className="vx-date-weekdays">
                {weekdays.map((day) => (
                  <span key={day} role="columnheader" aria-label={"星期" + day}>
                    {day}
                  </span>
                ))}
              </div>
              {Array.from({ length: 6 }, (_, week) => (
                <div key={week} role="row">
                  {Array.from({ length: 7 }, (_, position) => {
                    const date = atDate(
                      year,
                      month,
                      week * 7 + position - offset + 1,
                    );
                    const day = releaseDateValue(date);
                    return (
                      <div
                        key={day}
                        role="gridcell"
                        aria-selected={day === selected}
                      >
                        <button
                          type="button"
                          aria-label={day}
                          aria-current={day === today ? "date" : undefined}
                          data-date={day}
                          data-adjacent={
                            date.getUTCMonth() !== month || undefined
                          }
                          tabIndex={day === cursorValue ? 0 : -1}
                          disabled={+date < start || +date > end}
                          onKeyDown={(event) => handleGridKey(event, date)}
                          onClick={() => select(day)}
                        >
                          {date.getUTCDate()}
                        </button>
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
            <footer>
              <button
                type="button"
                onClick={() => select("")}
                disabled={!value}
              >
                清空
              </button>
              <button type="button" onClick={() => move(todayAsDate(), true)}>
                定位今天
              </button>
            </footer>
          </div>
        )}
      </div>
      {error ? (
        <small className="vx-field-error vx-date-error" id={id + "-error"}>
          {error}
        </small>
      ) : (
        <small className="vx-field-hint vx-date-help" id={id + "-help"}>
          {legacyYear && !value
            ? "原记录仅有 " + legacyYear + " 年，保存时需填完整年月日。"
            : hint}
        </small>
      )}
    </div>
  );
}
