import { Suspense } from "react";

import { Canvas } from "@/features/canvas/Canvas";
import { TopBar } from "@/features/canvas/components/TopBar";
import { NoticeToast } from "@/features/auth/NoticeToast";
import { PendingIntentHandler } from "@/features/auth/PendingIntentHandler";

export default function Home() {
  return (
    <>
      <Canvas />
      <TopBar />
      <Suspense fallback={null}>
        <PendingIntentHandler />
      </Suspense>
      <NoticeToast />
    </>
  );
}
