import { COPY } from "@/components/customer/copy";
import { BrandNotice } from "@/components/customer/brand-notice";

export function RestingScreen() {
  return <BrandNotice icon="😴" title={COPY.resting} body={COPY.restingBody} />;
}
