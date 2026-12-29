import { HasilSatu } from "@/components/ei/HasilTes";

export default function Halaman({ params }: { params: { id: string } }) { return <HasilSatu id={params.id} />; }
