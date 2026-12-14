import { useState } from "react";
import { router } from "expo-router";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Page, Copy, Action, Field } from "../../components/ui";
import { library } from "../../services/albums";
import { useSession } from "../../services/session";
export default function Albums() {
  const session = useSession();
  if (!session) return null;
  return <AlbumList session={session} />;
}
function AlbumList({
  session,
}: {
  session: NonNullable<ReturnType<typeof useSession>>;
}) {
  const api = library(session.accessToken);
  const [title, setTitle] = useState("");
  const list = useQuery({
    queryKey: ["albums", session.ownerId],
    queryFn: api.list,
  });
  const open = (id: string) =>
    router.push({ pathname: "/album", params: { id } });
  const create = useMutation({
    mutationFn: api.create,
    onSuccess: (album) => {
      setTitle("");
      list.refetch();
      open(album.id);
    },
  });
  return (
    <Page>
      <Copy title>My albums</Copy>
      <Field
        label="New album name"
        value={title}
        onChangeText={setTitle}
        maxLength={80}
        placeholder="Graduation day"
      />
      <Action
        label={create.isPending ? "Creating…" : "Create private album"}
        onPress={
          title.trim() && !create.isPending
            ? () => create.mutate(title.trim())
            : undefined
        }
      />
      {create.isError && (
        <Copy>Could not create this album. Check your connection.</Copy>
      )}
      {list.isLoading && <Copy>Loading albums…</Copy>}
      {list.isError && (
        <Action
          secondary
          label="Retry loading albums"
          onPress={() => list.refetch()}
        />
      )}
      {list.data?.length === 0 && (
        <Copy>Your first album will appear here.</Copy>
      )}
      {list.data?.map((a) => (
        <Action
          key={a.id}
          secondary
          label={a.title}
          onPress={() => open(a.id)}
        />
      ))}
    </Page>
  );
}
