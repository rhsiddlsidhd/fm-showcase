import { weatherIcon } from "../model/weather-icon";
import { weatherIconSrc } from "./assets";

export const WeatherIconImage = ({
  code,
  className,
}: {
  code: number;
  className?: string;
}) => {
  const { kind, name } = weatherIcon(code);
  // 원본 아이콘은 320×320이다. 표시 크기는 className이 정하고, 속성은 로드 전 자리를 잡는다.
  return (
    <img
      src={weatherIconSrc(kind)}
      alt={name}
      width={320}
      height={320}
      className={className}
    />
  );
};
