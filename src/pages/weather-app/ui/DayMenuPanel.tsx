import { formatWeekdayLong } from "../model/format";
import { MenuItem, MenuPanel } from "./Menu";

// 요일 선택기의 패널. 처음 열 때 받는다(LazyDropdown).
export const DayMenuPanel = ({
  days,
  onSelect,
}: {
  days: string[];
  onSelect: (day: string) => void;
}) => (
  <MenuPanel align="end">
    {days.map((day) => (
      <MenuItem key={day} onClick={() => onSelect(day)}>
        {formatWeekdayLong(day)}
      </MenuItem>
    ))}
  </MenuPanel>
);
