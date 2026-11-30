import { render, screen } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import forecastBerlin7d from "../api/fixtures/forecast-berlin-7d.json";
import { setupTestServer } from "@/shared/test";
import { WeatherApp } from "./WeatherApp";

// 크기가 정해지지 않은 이미지는 로드되면서 자리가 커져 아래 내용을 민다(CLS).
// 성능 측정에서 머리글의 아이콘이 로드되며 화면 전체가 밀린 것을 확인했다.
// 화면의 모든 이미지는 로드 전에도 자리를 잡도록 width·height 속성을 가진다.
const server = setupTestServer();

const FORECAST_URL = "https://api.open-meteo.com/v1/forecast";

const expectEveryImageSized = () => {
  // 장식 이미지(alt="")는 presentation 역할이라 img 역할과 함께 모은다.
  const images = [
    ...screen.queryAllByRole("img"),
    ...screen.queryAllByRole("presentation"),
  ].filter((element) => element.tagName === "IMG");
  expect(images.length).toBeGreaterThan(0);
  for (const image of images) {
    const label = image.getAttribute("src") ?? "";
    expect(image.getAttribute("width"), `${label}의 width`).toMatch(/^\d+$/);
    expect(image.getAttribute("height"), `${label}의 height`).toMatch(/^\d+$/);
  }
};

describe("이미지 크기", () => {
  it("날씨가 표시된 화면의 모든 이미지는 width와 height 속성을 가진다", async () => {
    server.use(
      http.get(FORECAST_URL, () => HttpResponse.json(forecastBerlin7d)),
    );
    render(<WeatherApp initialForecast={undefined} />);
    await screen.findByText("Berlin, Germany");

    expectEveryImageSized();
  });

  it("오류 화면의 모든 이미지는 width와 height 속성을 가진다", async () => {
    server.use(
      http.get(FORECAST_URL, () =>
        HttpResponse.json({ error: true }, { status: 400 }),
      ),
    );
    render(<WeatherApp initialForecast={undefined} />);
    await screen.findByRole("button", { name: "Retry" });

    expectEveryImageSized();
  });
});
