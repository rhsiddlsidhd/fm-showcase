import { Menu } from "@base-ui/react/menu";
import { Suspense, useState, type ReactElement, type ReactNode } from "react";

// 드롭다운의 뿌리와 트리거만 첫 화면에 두고, 패널은 처음 열 때 그린다.
// shared/ui/dropdown-menu는 트리거와 팝업(위치 계산 포함)을 한 모듈에 담아, 트리거만 가져와도
// 팝업 코드가 첫 화면 JS에 실린다. 그래서 뿌리와 트리거는 Base UI를 직접 쓰고,
// 패널(lazy 컴포넌트)만 shared/ui의 부품을 쓴다.
export const LazyDropdown = ({
  trigger,
  panel,
}: {
  trigger: ReactElement;
  panel: ReactNode;
}) => {
  const [opened, setOpened] = useState(false);
  return (
    <Menu.Root
      onOpenChange={(open) => {
        if (open) setOpened(true);
      }}
    >
      <Menu.Trigger render={trigger} />
      {opened && <Suspense fallback={null}>{panel}</Suspense>}
    </Menu.Root>
  );
};
