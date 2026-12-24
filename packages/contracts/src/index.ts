import {
  Type as T,
  type Static,
  type TProperties,
  type TSchema,
} from "@sinclair/typebox";
const id = () => T.String({ format: "uuid" }),
  nullable = <S extends TSchema>(s: S) => T.Union([s, T.Null()]);
const obj = <P extends TProperties>(name: string, properties: P) =>
  T.Object(properties, { $id: name, additionalProperties: false });
export const ErrorResponse = obj("ErrorResponse", {
  code: T.String(),
  message: T.String(),
});
export const Health = obj("Health", {
  status: T.Union([T.Literal("ok"), T.Literal("unavailable")]),
});
const storageSpace = {
  total: T.Number(),
  used: T.Number(),
  available: T.Number(),
};
export const RuntimeStatus = obj("RuntimeStatus", {
  checkedAt: T.String(),
  media: T.Object({
    path: T.String(),
    state: T.String(),
    space: nullable(T.Object(storageSpace)),
  }),
  disks: nullable(
    T.Array(T.Object({ name: T.String(), path: T.String(), ...storageSpace })),
  ),
  mediaRoots: T.Optional(
    T.Array(
      T.Object({
        name: T.String(),
        path: T.String(),
        state: T.String(),
        playbackOnly: T.Optional(T.Boolean()),
        space: nullable(T.Object(storageSpace)),
        capacityCheckedAt: nullable(T.String()),
      }),
    ),
  ),
  art: T.Object({ path: T.String(), bytes: T.Number(), state: T.String() }),
  pending: T.Integer(),
  postgres: T.String(),
  worker: nullable(
    T.Object({ count: T.Integer(), lastSeen: nullable(T.String()) }),
  ),
  ffprobe: nullable(T.String()),
  ffmpeg: nullable(T.String()),
  version: T.String(),
  compose: T.Boolean(),
  listenHost: T.String(),
  origins: T.Array(T.String()),
  sources: T.Array(T.String()),
});
const coverView = T.Optional(
  T.Union([T.Literal("backdrop"), T.Literal("poster")]),
);
export const ViewerPreferences = obj("ViewerPreferences", {
  appearance: T.Optional(T.Union([T.Literal("light"), T.Literal("dark")])),
  theme: T.Optional(
    T.Union([
      T.Literal("rose"),
      T.Literal("amber"),
      T.Literal("coral"),
      T.Literal("jade"),
      T.Literal("azure"),
      T.Literal("violet"),
    ]),
  ),
  detailCover: coverView,
  libraryCover: coverView,
  favoritesCover: coverView,
  actorWorksCover: coverView,
  seriesWorksCover: coverView,
  collectionWorksCover: coverView,
  seriesListCover: coverView,
});
export const Profile = obj("Profile", {
  viewerPreferences: T.Optional(T.Ref(ViewerPreferences)),
  id: id(),
  displayName: T.String(),
  username: T.String(),
});
export const Login = obj("Login", {
  username: T.String({ minLength: 1, maxLength: 80 }),
  password: T.String({ minLength: 1, maxLength: 128 }),
  installationId: id(),
  clientKind: T.Union([T.Literal("web"), T.Literal("android")]),
  deviceName: T.String({ minLength: 1, maxLength: 120 }),
});
export const LoginResult = obj("LoginResult", {
  profile: T.Ref(Profile),
  token: nullable(T.String()),
});
export const Category = obj("Category", {
  createdAt: T.Optional(T.String()),
  id: id(),
  name: T.String(),
  parentId: nullable(id()),
  isVisible: T.Boolean(),
  revision: T.Integer(),
});
export const CategoryVisibility = obj("CategoryVisibility", {
  expectedRevision: T.Integer({ minimum: 1 }),
  isVisible: T.Boolean(),
});
export const CategoryCreate = obj("CategoryCreate", {
  name: T.String({ minLength: 1, maxLength: 120 }),
});
export const CategoryPatch = obj("CategoryPatch", {
  ...CategoryCreate.properties,
  expectedRevision: T.Integer({ minimum: 1 }),
});
export const Person = obj("Person", {
  portraitId: T.Optional(nullable(id())),

  id: id(),
  fullName: T.String(),
  detailedName: nullable(T.String()),
  gender: T.String(),
  categoryId: id(),
  categoryName: T.String(),
  workCount: T.Integer(),
  isFavorite: T.Boolean(),
  revision: T.Integer(),
});
export const PersonCreate = obj("PersonCreate", {
  portraitId: T.Optional(nullable(id())),
  fullName: T.String({ minLength: 1, maxLength: 300 }),
  detailedName: T.Optional(nullable(T.String({ maxLength: 300 }))),
  gender: T.Optional(
    T.Union([
      T.Literal("unknown"),
      T.Literal("female"),
      T.Literal("male"),
      T.Literal("other"),
    ]),
  ),
  categoryId: id(),
});
export const PersonPatch = obj("PersonPatch", {
  portraitId: T.Optional(nullable(id())),
  expectedRevision: T.Integer({ minimum: 1 }),
  fullName: T.Optional(T.String({ minLength: 1, maxLength: 300 })),
  detailedName: T.Optional(nullable(T.String({ maxLength: 300 }))),
  gender: PersonCreate.properties.gender,
  categoryId: T.Optional(id()),
});
export const Franchise = obj("Franchise", {
  coverIds: T.Optional(T.Array(id())),
  coverId: T.Optional(nullable(id())),

  id: id(),
  name: T.String(),
  description: nullable(T.String()),
  categoryId: id(),
  categoryName: T.String(),
  workCount: T.Integer(),
  revision: T.Integer(),
});
const filmographyFacts = {
  firstYear: nullable(T.Integer()),
  lastYear: nullable(T.Integer()),
  cast: T.Array(T.String()),
};
export const PersonProfile = obj("PersonProfile", {
  record: T.Ref(Person),
  ...filmographyFacts,
});
export const FranchiseProfile = obj("FranchiseProfile", {
  record: T.Ref(Franchise),
  ...filmographyFacts,
});
export const PersonFavorite = obj("PersonFavorite", {
  isFavorite: T.Boolean(),
});
export const RecentFranchiseInput = obj("RecentFranchiseInput", {
  franchiseId: id(),
});
export const RecentFranchise = obj("RecentFranchise", {
  record: nullable(T.Ref(Franchise)),
  watched: T.Integer(),
});
export const FranchiseCreate = obj("FranchiseCreate", {
  coverId: T.Optional(nullable(id())),
  name: T.String({ minLength: 1, maxLength: 300 }),
  description: T.Optional(nullable(T.String({ maxLength: 10000 }))),
  categoryId: id(),
});
export const FranchisePatch = obj("FranchisePatch", {
  coverId: T.Optional(nullable(id())),
  expectedRevision: T.Integer({ minimum: 1 }),
  name: T.Optional(FranchiseCreate.properties.name),
  description: FranchiseCreate.properties.description,
  categoryId: T.Optional(id()),
});
export const SpecialRef = obj("SpecialRef", { id: id(), title: T.String() });
export const Media = obj("Media", {
  special: T.Optional(nullable(T.Ref(SpecialRef))),
  episodeNumber: T.Optional(nullable(T.Integer())),
  episodeLabel: T.Optional(nullable(T.String())),
  specialSeen: T.Optional(T.Boolean()),
  posterId: T.Optional(nullable(id())),
  backdropId: T.Optional(nullable(id())),
  durationMs: T.Optional(nullable(T.Integer({ format: "int64" }))),
  resumeMs: T.Optional(nullable(T.Integer({ format: "int64" }))),
  defaultEditionHeight: T.Optional(nullable(T.Integer({ minimum: 1 }))),

  id: id(),
  title: T.String(),
  summary: nullable(T.String()),
  kind: T.String(),
  releaseYear: nullable(T.Integer()),
  categoryId: id(),
  categoryName: T.String(),
  supportsChinese: T.Union([T.Boolean(), T.Null()]),
  createdAt: T.String(),
  revision: T.Integer(),
  isFavorite: T.Boolean(),
  rating: nullable(T.Integer()),
  watchedAt: nullable(T.String()),
  stateRevision: T.Integer(),
});
export const ManagementMedia = obj("ManagementMedia", {
  ...Media.properties,
  identifier: nullable(T.String()),
  actorNames: T.Array(T.String()),
  editionCount: T.Integer(),
  fileCount: T.Integer(),
  needsFileCheck: T.Boolean(),
});
const dictLinks = {
  tagIds: T.Optional(T.Array(id(), { uniqueItems: true, maxItems: 200 })),
  studioIds: T.Optional(T.Array(id(), { uniqueItems: true, maxItems: 100 })),
};
const stillIds = T.Optional(
  T.Array(id(), { uniqueItems: true, maxItems: 100 }),
);
export const ReplacedEdition = obj("ReplacedEdition", {
  filename: T.String(),
  name: T.String(),
});
export const ReplacementTarget = obj("ReplacementTarget", {
  editionId: id(),
  expectedRevision: T.Integer({ minimum: 1 }),
});
export const EditionRestore = obj("EditionRestore", { id: id() });
export const EditionCheck = obj("EditionCheck", {
  status: T.Union([
    T.Literal("present"),
    T.Literal("offline"),
    T.Literal("missing"),
    T.Literal("unreadable"),
    T.Literal("changed"),
    T.Literal("probe_failed"),
  ]),
});
export const EditionInfo = obj("EditionInfo", {
  id: id(),
  name: T.String(),
  isDefault: T.Boolean(),
  filename: T.String(),
  revision: T.Optional(T.Integer()),
  partCount: T.Optional(T.Integer()),
  durationMs: T.Optional(nullable(T.Integer({ format: "int64" }))),
  videoCodec: T.Optional(nullable(T.String())),
  replacedEdition: T.Optional(nullable(T.Ref(ReplacedEdition))),
  width: nullable(T.Integer()),
  height: nullable(T.Integer()),
  availability: T.String(),
});
export const EditionTarget = obj("EditionTarget", {
  mediaId: id(),
  replacement: T.Optional(T.Ref(ReplacementTarget)),
  name: T.String({ minLength: 1, maxLength: 160 }),
  makeDefault: T.Optional(T.Boolean()),
});

export const CollectionRef = obj("CollectionRef", {
  id: id(),
  name: T.String(),
});
export const MediaDetail = obj("MediaDetail", {
  episodeStillIds: T.Optional(
    T.Array(id(), {
      maxItems: 12,
      description: "容器没有自有剧照时按集序精选的分集剧照，仅供观看端展示。",
    }),
  ),
  playEpisodeId: T.Optional(id()),
  collections: T.Optional(T.Array(T.Ref(CollectionRef))),
  ...dictLinks,
  stillIds,
  directors: T.Optional(T.Array(T.Ref(Person))),
  editions: T.Optional(T.Array(T.Ref(EditionInfo))),
  pendingReplacementId: T.Optional(nullable(id())),
  pendingEdition: T.Optional(
    nullable(T.Object({ id: id(), replacement: T.Boolean() })),
  ),
  resumeEditionId: T.Optional(nullable(id())),
  releaseDate: T.Optional(nullable(T.String({ format: "date" }))),
  identifier: T.Optional(nullable(T.String())),
  episodes: T.Optional(T.Array(T.Ref(Media))),
  linkedFileCount: T.Optional(T.Integer({ minimum: 0 })),
  ...Media.properties,
  notes: nullable(T.String()),
  actors: T.Array(T.Ref(Person)),
  franchises: T.Array(T.Ref(Franchise)),
});
export const MediaPatch = obj("MediaPatch", {
  episodeOrder: T.Optional(
    T.Array(id(), { uniqueItems: true, minItems: 1, maxItems: 1000 }),
  ),
  stillIds,
  releaseDate: T.Optional(nullable(T.String({ format: "date" }))),
  identifier: T.Optional(nullable(T.String({ maxLength: 160 }))),
  directorIds: T.Optional(T.Array(id(), { uniqueItems: true, maxItems: 200 })),
  tagIds: dictLinks.tagIds,
  studioIds: T.Optional(T.Array(id(), { uniqueItems: true, maxItems: 1 })),
  posterId: T.Optional(nullable(id())),
  backdropId: T.Optional(nullable(id())),
  expectedRevision: T.Integer({ minimum: 1 }),
  title: T.Optional(T.String({ minLength: 1, maxLength: 1000 })),
  summary: T.Optional(nullable(T.String({ maxLength: 50000 }))),
  notes: T.Optional(nullable(T.String({ maxLength: 10000 }))),
  categoryId: T.Optional(id()),
  supportsChinese: T.Optional(T.Union([T.Boolean(), T.Null()])),
  actorIds: T.Optional(T.Array(id(), { uniqueItems: true, maxItems: 200 })),
  franchiseIds: T.Optional(T.Array(id(), { uniqueItems: true, maxItems: 1 })),
});
export const MediaStatePatch = obj("MediaStatePatch", {
  expectedRevision: T.Integer({ minimum: 0 }),
  isFavorite: T.Optional(T.Boolean()),
  rating: T.Optional(
    T.Union([T.Integer({ minimum: 1, maximum: 5 }), T.Null()]),
  ),
  watched: T.Optional(T.Boolean()),
});
export const Collection = obj("Collection", {
  coverIds: T.Optional(T.Array(id())),
  coverId: T.Optional(nullable(id())),
  id: id(),
  name: T.String(),
  description: nullable(T.String()),
  mediaIds: T.Array(id()),
  revision: T.Integer(),
});
export const ManagementCollection = obj("ManagementCollection", {
  id: id(),
  name: T.String(),
  description: nullable(T.String()),
  revision: T.Integer(),
  coverIds: T.Array(id()),
  workCount: T.Integer(),
});
export const CollectionOption = obj("CollectionOption", {
  ...ManagementCollection.properties,
  included: T.Boolean(),
});
export const MembershipChange = obj("MembershipChange", {
  collectionId: id(),
  included: T.Boolean(),
  expectedRevision: T.Integer({ minimum: 1 }),
});
export const MembershipPatch = obj("MembershipPatch", {
  changes: T.Array(T.Ref(MembershipChange), { minItems: 1 }),
});
export const CollectionCreate = obj("CollectionCreate", {
  name: T.String({ minLength: 1, maxLength: 120 }),
  description: T.Optional(nullable(T.String({ maxLength: 10000 }))),
});
export const CollectionPatch = obj("CollectionPatch", {
  ...CollectionCreate.properties,
  expectedRevision: T.Integer({ minimum: 1 }),
});
export const CollectionItems = obj("CollectionItems", {
  expectedRevision: T.Integer({ minimum: 1 }),
  mediaIds: T.Array(id(), { uniqueItems: true, maxItems: 1000 }),
});
export const IdParams = T.Object({ id: id() }, { additionalProperties: false });
const commonQuery = {
  q: T.Optional(T.String({ maxLength: 200 })),
  categoryId: T.Optional(id()),
  direction: T.Optional(T.Union([T.Literal("asc"), T.Literal("desc")])),
  page: T.Optional(T.Integer({ minimum: 1, maximum: 10000, default: 1 })),
  pageSize: T.Optional(T.Integer({ minimum: 1, maximum: 100, default: 24 })),
};
export const TagTopic = obj("TagTopic", {
  id: id(),
  categoryId: id(),
  name: T.String(),
  isEnabled: T.Boolean(),
  revision: T.Integer(),
});
export const TagTopicCreate = obj("TagTopicCreate", {
  categoryId: id(),
  name: T.String({ minLength: 1, maxLength: 120 }),
});
export const TagTopicEdit = obj("TagTopicEdit", {
  name: TagTopicCreate.properties.name,
  isEnabled: T.Boolean(),
  expectedRevision: T.Integer({ minimum: 1 }),
});
export const DictionaryEntry = obj("DictionaryEntry", {
  topicId: T.Optional(nullable(id())),
  topicEnabled: T.Optional(T.Boolean()),
  id: id(),
  name: T.String(),
  kind: T.String(),
  categoryId: nullable(id()),
  detail: nullable(T.String()),
  isVisible: T.Boolean(),
  workCount: T.Integer(),
  revision: T.Integer(),
});
export const DictionaryWrite = obj("DictionaryWrite", {
  topicId: T.Optional(id()),
  kind: T.Union([T.Literal("tag"), T.Literal("studio")]),
  name: T.String({ minLength: 1, maxLength: 300 }),
  categoryId: T.Optional(nullable(id())),
  detail: T.Optional(nullable(T.String({ maxLength: 10000 }))),
  isVisible: T.Optional(T.Boolean()),
});
export const DictionaryEdit = obj("DictionaryEdit", {
  ...DictionaryWrite.properties,
  expectedRevision: T.Integer({ minimum: 1 }),
});
export const ArchiveEntry = obj("ArchiveEntry", {
  id: id(),
  name: T.String(),
  kind: T.String(),
  archivedAt: T.String(),
});
export const BrowseFacts = obj("BrowseFacts", {
  collections: T.Optional(T.Integer()),
  films: T.Integer(),
  actors: T.Integer(),
  series: T.Integer(),
  favorites: T.Integer(),
  watched: T.Integer(),
  years: T.Array(T.Integer()),
});
export const MediaListQuery = T.Object(
  {
    ...commonQuery,
    favorite: T.Optional(T.Boolean()),
    watched: T.Optional(T.Boolean()),
    year: T.Optional(T.Integer({ minimum: 1800, maximum: 2500 })),
    ratingMin: T.Optional(T.Integer({ minimum: 1, maximum: 5 })),
    unrated: T.Optional(T.Boolean()),
    resumable: T.Optional(T.Boolean()),
    personal: T.Optional(T.Boolean()),
    episodesOnly: T.Optional(T.Boolean()),
    includeEpisodes: T.Optional(T.Boolean()),
    sort: T.Optional(
      T.Union([
        T.Literal("createdAt"),
        T.Literal("name"),
        T.Literal("year"),
        T.Literal("rating"),
        T.Literal("lastPlayed"),
      ]),
    ),
    actorId: T.Optional(id()),
    franchiseId: T.Optional(id()),
    collectionId: T.Optional(id()),
  },
  { additionalProperties: false },
);
export const ManagementMediaListQuery = T.Object(
  {
    ...MediaListQuery.properties,
    resolution: T.Optional(
      T.Union(
        [
          T.Literal("2160p"),
          T.Literal("1080p"),
          T.Literal("720p"),
          T.Literal("576p"),
          T.Literal("480p"),
          T.Literal("below360p"),
          T.Literal("unknown"),
        ],
        { description: "Resolution tier of the default edition." },
      ),
    ),
    chineseSubtitles: T.Optional(
      T.Union(
        [
          T.Literal("supported"),
          T.Literal("unsupported"),
          T.Literal("unknown"),
        ],
        {
          description:
            "Catalog's Chinese support flag, as recorded in the film's metadata.",
        },
      ),
    ),
  },
  { additionalProperties: false },
);
export type ManagementMediaQuery = Static<typeof ManagementMediaListQuery>;

const createdAndCountQuery = {
  q: commonQuery.q,
  direction: commonQuery.direction,
  page: commonQuery.page,
  pageSize: commonQuery.pageSize,
  sort: T.Optional(T.Union([T.Literal("createdAt"), T.Literal("count")])),
};
export const ManagementCollectionListQuery = T.Object(createdAndCountQuery, {
  additionalProperties: false,
});
export type ManagementCollectionQuery = Static<
  typeof ManagementCollectionListQuery
>;

export const ManagementStudioListQuery = T.Object(
  {
    ...createdAndCountQuery,
    hasWorks: T.Optional(T.Boolean()),
  },
  { additionalProperties: false },
);

export const RelatedListQuery = T.Object(
  {
    ...commonQuery,
    sort: T.Optional(
      T.Union([T.Literal("createdAt"), T.Literal("name"), T.Literal("count")]),
    ),
  },
  { additionalProperties: false },
);
export const SpecialViewQuery = T.Object(
  {
    grouped: T.Optional(
      T.Boolean({ description: "按作品展示容器与分集，默认平铺可播放视频" }),
    ),
  },
  { additionalProperties: false },
);
export const SpecialListQuery = T.Object(
  {
    ...RelatedListQuery.properties,
    ...SpecialViewQuery.properties,
  },
  { additionalProperties: false },
);
export const PersonListQuery = T.Object(
  {
    ...RelatedListQuery.properties,
    favorite: T.Optional(T.Boolean()),
    gender: PersonCreate.properties.gender,
    sort: T.Optional(
      T.Union([
        T.Literal("createdAt"),
        T.Literal("name"),
        T.Literal("count"),
        T.Literal("favoritedAt"),
      ]),
    ),
  },
  { additionalProperties: false },
);
export type PersonQuery = Static<typeof PersonListQuery>;
export type Query = Omit<Static<typeof MediaListQuery>, "sort"> & {
  sort?: PersonQuery["sort"] | "year" | "rating" | "lastPlayed";
};
const page = <S extends TSchema>(name: string, item: S) =>
  obj(name, {
    items: T.Array(T.Ref(item)),
    total: T.Integer(),
    page: T.Integer(),
    pageSize: T.Integer(),
  });
export const DailyPicks = obj("DailyPicks", {
  period: T.String(),
  nextUpdate: T.String(),
  items: T.Array(T.Ref(Media)),
});
export const PickFilters = obj("PickFilters", {
  ...T.Pick(MediaListQuery, [
    "q",
    "categoryId",
    "episodesOnly",
    "year",
    "watched",
    "favorite",
    "ratingMin",
    "unrated",
  ]).properties,
});
export const DrawInput = obj("DrawInput", {
  amount: T.Integer({ enum: [1, 10, 20] }),
  filters: T.Ref(PickFilters),
  sessionId: T.Optional(id()),
  batch: T.Optional(T.Integer({ minimum: 1 })),
});
export const DrawResult = obj("DrawResult", {
  sessionId: id(),
  batch: T.Integer(),
  total: T.Integer(),
  items: T.Array(T.Ref(Media)),
});
export const HistoryItem = obj("HistoryItem", {
  ...Media.properties,
  playedAt: T.String(),
  completed: T.Boolean(),
});
export const PlaybackVisit = obj("PlaybackVisit", {
  id: id(),
  edition: T.String(),
  playedAt: T.String(),
  positionMs: T.Number(),
  completed: T.Boolean(),
});
export const PlaybackVisitPage = page("PlaybackVisitPage", PlaybackVisit);
export const HistoryPage = page("HistoryPage", HistoryItem);
export const HistoryQuery = T.Object(
  { page: commonQuery.page, pageSize: commonQuery.pageSize },
  { additionalProperties: false },
);
export const ManagementStudio = obj("ManagementStudio", {
  id: id(),
  name: T.String(),
  detail: nullable(T.String()),
  createdAt: T.String(),
  workCount: T.Integer(),
  revision: T.Integer(),
});
export const ManagementStudioPage = page(
  "ManagementStudioPage",
  ManagementStudio,
);
export const DictionaryChoice = obj("DictionaryChoice", {
  id: id(),
  name: T.String(),
  detail: nullable(T.String()),
});
export const DictionaryChoicePage = page(
  "DictionaryChoicePage",
  DictionaryChoice,
);
export const DictionaryChoiceQuery = T.Object(
  {
    ...commonQuery,
    kind: T.Union([T.Literal("tag"), T.Literal("studio")]),
    ids: T.Optional(T.String({ maxLength: 8000, pattern: "^[0-9a-fA-F,-]+$" })),
  },
  { additionalProperties: false },
);
const targetLocation = {
  target: T.String(),
  dir: T.String({ maxLength: 2048 }),
};
export const PublishEdition = obj("PublishEdition", {
  destination: T.Optional(
    T.Object(targetLocation, { additionalProperties: false }),
  ),
  ...EditionTarget.properties,
  expectedRevision: T.Integer({ minimum: 1 }),
});
export const Special = obj("Special", {
  customCoverId: T.Optional(nullable(id())),
  draftCount: T.Optional(T.Integer()),
  ...SpecialRef.properties,
  categoryId: id(),
  categoryName: T.String(),
  description: nullable(T.String()),
  coverId: nullable(id()),
  workCount: T.Integer(),
  watchedCount: T.Integer(),
  durationMs: nullable(T.Integer({ format: "int64" })),
});
export const SpecialWork = obj("SpecialWork", {
  id: id(),
  title: T.String(),
  draft: T.Boolean(),
  editorId: id(),
  episodeCount: T.Integer(),
  covers: T.Array(id()),
});
export const SpecialManagement = obj("SpecialManagement", {
  record: T.Ref(Special),
  revision: T.Integer(),
  automaticCoverId: nullable(id()),
  works: T.Array(T.Ref(SpecialWork)),
});
export const SpecialEdit = obj("SpecialEdit", {
  expectedRevision: T.Integer({ minimum: 1 }),
  title: T.String({ minLength: 1, maxLength: 300 }),
  categoryId: id(),
  description: nullable(T.String({ maxLength: 2000 })),
  coverId: nullable(id()),
  workIds: T.Optional(T.Array(id(), { uniqueItems: true })),
});
export const SpecialPage = page("SpecialPage", Special);
export const SpecialEpisode = obj("SpecialEpisode", {
  media: T.Ref(Media),
  people: T.Array(T.String()),
  seen: T.Boolean(),
});
export const SpecialClip = obj("SpecialClip", {
  ...SpecialEpisode.properties,
  episodes: T.Optional(T.Array(T.Ref(SpecialEpisode))),
  playId: T.Optional(id()),
});
export const SpecialDetail = obj("SpecialDetail", {
  record: T.Ref(Special),
  clips: T.Array(T.Ref(SpecialClip)),
  startId: id(),
});
export const MediaPage = page("MediaPage", Media),
  ManagementCollectionPage = page(
    "ManagementCollectionPage",
    ManagementCollection,
  ),
  ManagementMediaPage = page("ManagementMediaPage", ManagementMedia),
  PersonPage = page("PersonPage", Person),
  FranchisePage = page("FranchisePage", Franchise);
const names = T.Array(T.String({ minLength: 1, maxLength: 300 }), {
  maxItems: 100,
  uniqueItems: true,
});
export const SourceNames = obj("SourceNames", {
  actors: names,
  directors: names,
  series: names,
  tags: T.Array(T.String({ minLength: 1, maxLength: 120 }), {
    maxItems: 100,
    uniqueItems: true,
  }),
  studios: names,
});
export const SourceCandidate = obj("SourceCandidate", {
  ...SourceNames.properties,
  previews: T.Optional(T.Array(T.String())),
  references: T.Optional(
    T.Array(
      T.Object({
        kind: T.Union([
          T.Literal("actors"),
          T.Literal("series"),
          T.Literal("tags"),
          T.Literal("directors"),
          T.Literal("studios"),
        ]),
        name: T.String(),
        url: T.String(),
      }),
    ),
  ),
  title: T.String(),
  identifier: T.String(),
  url: T.String(),
  releaseDate: nullable(T.String()),
  summary: nullable(T.String()),
  posterId: nullable(id()),
  supportsChinese: nullable(T.Boolean()),
});
export const LookupChoice = obj("LookupChoice", {
  title: T.String(),
  identifier: T.String(),
  url: T.String(),
});
export const SourceLookup = obj("SourceLookup", {
  id: id(),
  provider: T.String(),
  query: T.String(),
  state: T.Union([
    T.Literal("queued"),
    T.Literal("running"),
    T.Literal("failed"),
    T.Literal("choices"),
    T.Literal("succeeded"),
  ]),
  candidate: nullable(T.Ref(SourceCandidate)),
  choices: T.Array(T.Ref(LookupChoice)),
  message: nullable(T.String()),
  appliedFields: T.Array(T.String()),
});
export const SourceProvider = obj("SourceProvider", {
  code: T.String(),
  name: T.String(),
});
export const JavdbSessionStatus = obj("JavdbSessionStatus", {
  state: T.Union([
    T.Literal("unconfigured"),
    T.Literal("unchecked"),
    T.Literal("credential_unavailable"),
    T.Literal("authenticated"),
    T.Literal("login_required"),
    T.Literal("blocked"),
    T.Literal("rate_limited"),
    T.Literal("unavailable"),
    T.Literal("unrecognized"),
  ]),
  credential: T.Union([
    T.Literal("none"),
    T.Literal("environment"),
    T.Literal("saved"),
  ]),
  checkedAt: nullable(T.String({ format: "date-time" })),
  loginUrl: T.String({ format: "uri" }),
  canSave: T.Boolean(),
});
export const JavdbCookie = obj("JavdbCookie", {
  cookie: T.String({ minLength: 1, maxLength: 8192, writeOnly: true }),
});
export const NewDraft = obj("NewDraft", {
  releaseDate: T.Optional(nullable(T.String({ format: "date" }))),
  title: T.String({ minLength: 1, maxLength: 1000 }),
  identifier: T.String({ minLength: 1, maxLength: 160 }),
});
export const DraftJavdbUrl = obj("DraftJavdbUrl", {
  url: nullable(T.String({ minLength: 1, maxLength: 420 })),
  expectedRevision: T.Integer({ minimum: 1 }),
});
export const RunLookup = obj("RunLookup", {
  provider: T.String({ minLength: 1, maxLength: 64 }),
  query: T.String({ minLength: 1, maxLength: 420 }),
  expectedRevision: T.Integer({ minimum: 1 }),
});
export const ApplyLookup = obj("ApplyLookup", {
  lookupId: id(),
  expectedRevision: T.Integer({ minimum: 1 }),
  fields: T.Array(
    T.Union([
      T.Literal("title"),
      T.Literal("identifier"),
      T.Literal("summary"),
      T.Literal("releaseDate"),
      T.Literal("posterId"),
      T.Literal("supportsChinese"),
      T.Literal("actors"),
      T.Literal("directors"),
      T.Literal("series"),
      T.Literal("tags"),
      T.Literal("studios"),
    ]),
    { minItems: 1, uniqueItems: true },
  ),
});
export const ImportFields = obj("ImportFields", {
  stillIds,
  sourceNames: T.Optional(T.Ref(SourceNames)),
  identifier: T.Optional(nullable(T.String({ maxLength: 160 }))),
  releaseDate: T.Optional(nullable(T.String({ format: "date" }))),
  directorIds: T.Optional(T.Array(id(), { uniqueItems: true, maxItems: 200 })),
  ...dictLinks,
  posterId: T.Optional(nullable(id())),
  backdropId: T.Optional(nullable(id())),
  title: T.String({ minLength: 1, maxLength: 1000 }),
  summary: nullable(T.String({ maxLength: 50000 })),
  notes: nullable(T.String({ maxLength: 10000 })),
  releaseYear: nullable(T.Integer({ minimum: 1800, maximum: 2500 })),
  categoryId: id(),
  supportsChinese: T.Union([T.Boolean(), T.Null()]),
  actorIds: T.Array(id(), { uniqueItems: true, maxItems: 200 }),
  franchiseIds: T.Array(id(), { uniqueItems: true, maxItems: 100 }),
});
export const RevisionInput = obj("RevisionInput", {
  expectedRevision: T.Integer({ minimum: 1 }),
});
export const ImportFileDateQuery = T.Object(
  {
    expectedRevision: T.Integer({ minimum: 1, description: "当前草稿修订号" }),
  },
  { additionalProperties: false },
);
export const ImportFileDate = obj("ImportFileDate", {
  addedAt: T.String({ format: "date-time" }),
  source: T.Union([T.Literal("folder"), T.Literal("scan")]),
});
export const GeneratedStills = obj("GeneratedStills", {
  ...RevisionInput.properties,
  stillIds: T.Array(id(), { minItems: 1, maxItems: 12, uniqueItems: true }),
});
export const GeneratedCovers = obj("GeneratedCovers", {
  overwrite: T.Boolean(),
  backdropId: T.Optional(id()),
  posterId: T.Optional(id()),
});
export const FillDraftMetadata = obj("FillDraftMetadata", {
  title: T.Optional(ImportFields.properties.title),
  supportsChinese: T.Optional(nullable(T.Boolean())),
  covers: T.Optional(T.Ref(GeneratedCovers)),
  ...RevisionInput.properties,
  releaseDate: T.Optional(
    T.String({
      format: "date",
      description: "按本地日历换算的文件添加日期",
    }),
  ),
  actorIds: T.Optional(
    T.Array(id(), {
      minItems: 1,
      maxItems: 200,
      uniqueItems: true,
      description: "依次追加的演员",
    }),
  ),
});
const localIdentifierCode = T.String({ pattern: "^VX-[A-HJ-NP-Z2-9]{8}$" });
export const LocalIdentifierPreview = obj("LocalIdentifierPreview", {
  identifier: localIdentifierCode,
});
export const ImportEdit = obj("ImportEdit", {
  generatedIdentifier: T.Optional(localIdentifierCode),
  ...RevisionInput.properties,
  fields: T.Ref(ImportFields),
});
const fileSelection = {
  inboxVolumeId: T.Optional(id()),
  expectedInbox: T.Optional(T.String({ maxLength: 2048 })),
  relativePath: T.String({ minLength: 1, maxLength: 2048 }),
};
export const ManualFile = obj("ManualFile", {
  ...fileSelection,
  batchId: T.Optional(id()),
});
export const SelectedImport = obj("SelectedImport", {
  id: id(),
  batchId: id(),
  existing: T.Boolean(),
});
export const BindFile = obj("BindFile", {
  ...fileSelection,
  ...RevisionInput.properties,
});
export const ScanResult = obj("ScanResult", { id: id() });
export const GroupMember = obj("GroupMember", {
  id: id(),
  revision: T.Integer({ minimum: 1 }),
});
export const SpecialMember = obj("SpecialMember", {
  ...GroupMember.properties,
  title: T.String({ minLength: 1, maxLength: 1000 }),
});
export const DeleteDrafts = obj("DeleteDrafts", {
  members: T.Array(T.Ref(GroupMember), { minItems: 1, maxItems: 200 }),
});
export const RemoveSpecialDrafts = obj("RemoveSpecialDrafts", {
  members: T.Array(T.Ref(GroupMember), { minItems: 1, maxItems: 200 }),
});
export const SpecialInput = obj("SpecialInput", {
  specialId: T.Optional(id()),
  title: T.Optional(T.String({ minLength: 1, maxLength: 300 })),
  categoryId: T.Optional(id()),
  description: T.Optional(T.String({ maxLength: 2000 })),
  generateMissing: T.Boolean(),
  members: T.Array(T.Ref(SpecialMember), { minItems: 1, maxItems: 200 }),
});
const episodeFormat = T.Optional(
  T.Union([T.Literal("number"), T.Literal("halves"), T.Literal("thirds")]),
);
export const GroupInput = obj("GroupInput", {
  format: episodeFormat,
  title: T.String({ minLength: 1, maxLength: 300 }),
  sourceId: T.Optional(id()),
  startNumber: T.Optional(T.Integer({ minimum: 1, maximum: 9000 })),
  members: T.Array(T.Ref(GroupMember), { minItems: 2, maxItems: 100 }),
});
export const GroupInfo = obj("GroupInfo", {
  format: episodeFormat,
  total: T.Optional(T.Integer({ minimum: 2, maximum: 100 })),
  sourceId: T.Optional(id()),
  id: id(),
  title: T.String(),
  position: T.Integer(),
});
export const DownloadDirectory = obj("DownloadDirectory", {
  volumeId: T.Optional(id()),
  expectedVolumeId: T.Optional(nullable(id())),
  dir: T.String({ minLength: 1, maxLength: 2048 }),
  expected: nullable(T.String({ maxLength: 2048 })),
});
export const DirectoryView = obj("DirectoryView", {
  inboxVolumeId: T.Optional(nullable(id())),
  inboxVolumes: T.Optional(
    T.Array(T.Object({ id: id(), name: T.String(), status: T.String() })),
  ),
  volume: T.Optional(T.String()),
  inbox: nullable(T.String()),
  targets: T.Array(T.Object({ key: T.String(), label: T.String() })),
  entries: T.Array(
    T.Object({
      name: T.String(),
      folder: T.Boolean(),
      videoCount: T.Optional(T.Integer({ minimum: 0 })),
      draftId: T.Optional(id()),
    }),
  ),
  used: T.Integer(),
  totalVideoCount: T.Optional(T.Integer({ minimum: 0 })),
  pending: T.Optional(T.Integer()),
  availableBytes: T.Optional(T.String()),
  limit: T.Integer(),
});
export const BrowseDirectory = T.Object(
  {
    summaryOnly: T.Optional(T.Boolean()),
    volumeId: T.Optional(id()),
    area: T.Optional(
      T.Union([T.Literal("inbox"), T.Literal("volume"), T.Literal("target")]),
    ),
    target: T.Optional(T.String()),
    dir: T.Optional(T.String({ maxLength: 2048 })),
  },
  { additionalProperties: false },
);
export const CreateTargetDirectory = obj("CreateTargetDirectory", {
  ...targetLocation,
  name: T.String({ minLength: 1, maxLength: 255 }),
});
export const TargetDirectoryResult = obj("TargetDirectoryResult", {
  dir: T.String(),
  created: T.Boolean(),
});
export const TargetPlan = obj("TargetPlan", {
  members: T.Array(
    T.Object({ id: id(), revision: T.Integer({ minimum: 1 }) }),
    { minItems: 1, maxItems: 200 },
  ),
  ...targetLocation,
});
export const PlanCount = obj("PlanCount", { count: T.Integer() });
export const MoveInfo = obj("MoveInfo", {
  canCancelAppend: T.Optional(T.Boolean()),
  selection: T.Optional(
    T.Object({
      ...targetLocation,
      // Historic plans may still contain an uncreated last component.
      newFolder: T.Optional(T.String({ minLength: 1, maxLength: 255 })),
    }),
  ),
  target: T.String(),
  directory: T.String(),
  source: T.String(),
  state: T.String(),
  error: nullable(T.String()),
});
export const ImportRow = obj("ImportRow", {
  special: T.Optional(nullable(T.Ref(SpecialRef))),
  localIdentifier: T.Optional(T.Boolean()),
  batchId: id(),
  javdbUrl: T.Optional(nullable(T.String())),
  width: T.Optional(nullable(T.Integer())),
  height: T.Optional(nullable(T.Integer())),
  editionTarget: T.Optional(nullable(T.Ref(EditionTarget))),
  needsTarget: T.Optional(T.Boolean()),
  move: T.Optional(nullable(T.Ref(MoveInfo))),
  lookup: T.Optional(nullable(T.Ref(SourceLookup))),
  directors: T.Optional(T.Array(T.String())),
  group: T.Optional(nullable(T.Ref(GroupInfo))),
  id: id(),
  revision: T.Integer(),
  fields: T.Ref(ImportFields),
  relativePath: T.String(),
  sizeBytes: T.String(),
  durationMs: nullable(T.Integer({ format: "int64" })),
  format: nullable(T.String()),
  probeStatus: T.String(),
  availability: T.String(),
  reviewed: T.Boolean(),
  publishedMediaId: nullable(id()),
  categoryName: T.String(),
  actors: T.Array(T.String()),
  series: T.Array(T.String()),
  videoCodec: nullable(T.String()),
});
export const ImportQueue = obj("ImportQueue", {
  rootPath: T.Optional(T.String()),
  items: T.Array(T.Ref(ImportRow)),
  total: T.Integer(),
  page: T.Integer(),
  pageSize: T.Integer(),
  scanning: T.Boolean(),
  lookingUp: T.Boolean(),
  rootStatus: T.String(),
});
const batchCounts = {
  all: T.Integer(),
  pending: T.Integer(),
  reviewed: T.Integer(),
  published: T.Integer(),
  remaining: T.Integer(),
  failedMoves: T.Integer(),
  active: T.Boolean(),
};
export const ImportSummary = obj("ImportSummary", {
  ...batchCounts,
  latestBatchId: nullable(id()),
  latestRemaining: T.Integer(),
  canAppend: T.Boolean(),
});
export const ImportSummaryQuery = T.Object(
  { batchId: T.Optional(id()) },
  { additionalProperties: false },
);
export const ImportBatch = obj("ImportBatch", {
  ...batchCounts,
  id: id(),
  createdAt: T.String(),
  mode: T.String(),
  sample: T.String(),
});
export const ImportBatches = obj("ImportBatches", {
  items: T.Array(T.Ref(ImportBatch)),
  total: T.Integer(),
  page: T.Integer(),
  pageSize: T.Integer(),
});
export const ImportBatchQuery = T.Object(
  {
    history: T.Optional(T.Boolean()),
    q: commonQuery.q,
    from: T.Optional(T.String({ format: "date-time" })),
    until: T.Optional(T.String({ format: "date-time" })),
    page: commonQuery.page,
    pageSize: commonQuery.pageSize,
  },
  { additionalProperties: false },
);
export const ImportQuery = T.Object(
  {
    batchId: T.Optional(id()),
    unfinished: T.Optional(T.Boolean()),
    groupId: T.Optional(id()),
    stage: T.Optional(
      T.Union([
        T.Literal("pending"),
        T.Literal("reviewed"),
        T.Literal("published"),
      ]),
    ),
    q: commonQuery.q,
    page: commonQuery.page,
    pageSize: commonQuery.pageSize,
    status: T.Optional(
      T.Union([
        T.Literal("episode"),
        T.Literal("all"),
        T.Literal("pending"),
        T.Literal("missing"),
        T.Literal("blocked"),
        T.Literal("failed"),
        T.Literal("unbound"),
        T.Literal("lookupFailed"),
        T.Literal("retrieved"),
        T.Literal("reviewed"),
        T.Literal("published"),
      ]),
    ),
  },
  { additionalProperties: false },
);
export const PlaybackRequest = obj("PlaybackRequest", {
  editionId: T.Optional(id()),
  mediaId: id(),
  intent: T.Union([
    T.Literal("play"),
    T.Literal("resume"),
    T.Literal("restart"),
  ]),
});
export const PlaybackOpen = obj("PlaybackOpen", {
  ...PlaybackRequest.properties,
  requestId: id(),
});
export const PlaybackPlan = obj("PlaybackPlan", {
  mediaId: id(),
  editionId: id(),
  partId: id(),
  positionMs: T.Integer({ format: "int64" }),
  durationMs: T.Integer({ format: "int64" }),
  mode: T.String(),
  completed: T.Boolean(),
  mime: T.String(),
  videoCodec: nullable(T.String()),
  audioCodec: nullable(T.String()),
});
export const SubtitleFile = obj("SubtitleFile", {
  format: T.Union([T.Literal("srt"), T.Literal("vtt")]),
  base64: T.String({ minLength: 1, maxLength: 2796204 }),
});
export const SubtitleCue = obj("SubtitleCue", {
  startMs: T.Integer(),
  endMs: T.Integer(),
  text: T.String(),
});
export const SubtitleContent = obj("SubtitleContent", {
  encoding: T.String(),
  cues: T.Array(T.Ref(SubtitleCue)),
});
export const SubtitleTrack = obj("SubtitleTrack", {
  id: id(),
  label: T.String(),
  language: T.String(),
  format: T.String(),
  isDefault: T.Boolean(),
  cueCount: T.Integer(),
  offsetMs: T.Integer(),
});
export const SubtitleList = obj("SubtitleList", {
  revision: T.Integer(),
  tracks: T.Array(T.Ref(SubtitleTrack)),
});
export const SubtitleWrite = obj("SubtitleWrite", {
  expectedRevision: T.Integer({ minimum: 0 }),
  subtitleId: T.Optional(id()),
  label: T.String({ minLength: 1, maxLength: 80 }),
  language: T.String({ minLength: 1, maxLength: 32 }),
  isDefault: T.Boolean(),
  file: T.Optional(T.Ref(SubtitleFile)),
});
export const SubtitleRemove = obj("SubtitleRemove", {
  expectedRevision: T.Integer({ minimum: 0 }),
  subtitleId: id(),
});
export const SubtitleParams = T.Object({ id: id(), subtitleId: id() });
export const SubtitleChoice = obj("SubtitleChoice", {
  subtitleId: nullable(id()),
  offsetMs: T.Optional(
    nullable(T.Integer({ minimum: -60000, maximum: 60000, multipleOf: 500 })),
  ),
});
export const PlaybackSubtitles = obj("PlaybackSubtitles", {
  tracks: T.Array(T.Ref(SubtitleTrack)),
  selectedId: nullable(id()),
});
export const PlaybackSession = obj("PlaybackSession", {
  ...PlaybackPlan.properties,
  sessionId: id(),
  streamUrl: T.String(),
  subtitles: T.Optional(T.Ref(PlaybackSubtitles)),
});
export const PlaybackEvent = obj("PlaybackEvent", {
  eventId: id(),
  seq: T.Integer({ minimum: 1, maximum: 2147483647 }),
  partId: id(),
  positionMs: T.Integer({
    format: "int64",
    minimum: 0,
    maximum: Number.MAX_SAFE_INTEGER,
  }),
  kind: T.Union([
    T.Literal("start"),
    T.Literal("progress"),
    T.Literal("seek"),
    T.Literal("pause"),
    T.Literal("ended"),
  ]),
});
export const PlaybackAck = obj("PlaybackAck", { status: T.String() });
const downloadSource = {
  volumeId: id(),
  relativePath: T.String({ minLength: 1, maxLength: 2048 }),
};
export const InspectReplacement = obj("InspectReplacement", {
  ...downloadSource,
  ...RevisionInput.properties,
});
const replacementFile = {
  ...InspectReplacement.properties,
  fileVersion: T.String({ pattern: "^[0-9]+:[0-9]+$", maxLength: 80 }),
  stem: T.String({ maxLength: 300 }),
};
export const InspectAppendEdition = obj("InspectAppendEdition", {
  destination: T.Optional(
    T.Object(targetLocation, { additionalProperties: false }),
  ),
  ...downloadSource,
  ...RevisionInput.properties,
});
export const AppendEditionFile = obj("AppendEditionFile", {
  requestId: id(),
  fileVersion: replacementFile.fileVersion,
  targetPath: T.String(),
});
export const SubmitAppendEdition = obj("SubmitAppendEdition", {
  ...InspectAppendEdition.properties,
  requestId: id(),
  fileVersion: replacementFile.fileVersion,
  name: EditionTarget.properties.name,
  makeDefault: T.Boolean(),
});
export const CheckReplacementName = obj(
  "CheckReplacementName",
  replacementFile,
);
export const SubmitReplacement = obj("SubmitReplacement", {
  ...replacementFile,
  requestId: id(),
});
export const ReplacementPreviewQuery = T.Object(
  {
    ...downloadSource,
    fileVersion: replacementFile.fileVersion,
    format: T.Union([T.Literal("mp4"), T.Literal("matroska")]),
  },
  { additionalProperties: false },
);
export const ReplacementFileInfo = obj("ReplacementFileInfo", {
  requestId: id(),
  relativePath: T.String(),
  volume: T.String(),
  fileVersion: replacementFile.fileVersion,
  format: ReplacementPreviewQuery.properties.format,
  width: nullable(T.Integer()),
  height: nullable(T.Integer()),
  videoCodec: nullable(T.String()),
  durationMs: T.Integer({ format: "int64" }),
  extension: T.String(),
  suggestedStem: T.String(),
  targetDirectory: T.String(),
});
export const ReplacementNameCheck = obj("ReplacementNameCheck", {
  path: nullable(T.String()),
  error: nullable(T.String()),
});

const frameSource = {
  kind: T.Union([T.Literal("draft"), T.Literal("edition")]),
  id: id(),
  revision: T.Integer({ minimum: 1 }),
  part: T.Integer({ minimum: 1 }),
};
export const FrameVideoQuery = T.Object(frameSource, {
  additionalProperties: false,
});
export const ArtworkFrameRequest = obj("ArtworkFrameRequest", {
  ...frameSource,
  mode: T.Union([
    T.Literal("thumbnail"),
    T.Literal("frame"),
    T.Literal("previous"),
    T.Literal("next"),
  ]),
  timeUs: T.Integer({
    format: "int64",
    minimum: 0,
    maximum: Number.MAX_SAFE_INTEGER,
    description: "微秒时间点。取样时由 fraction 指定，传 0。",
  }),
  fraction: T.Optional(
    T.Number({
      minimum: 0,
      maximum: 1,
      description: "缩略图在当前文件段中的相对位置",
    }),
  ),
});
export const ArtworkFrame = obj("ArtworkFrame", {
  timeUs: T.Integer({ format: "int64" }),
  durationMs: T.Integer({ format: "int64" }),
  jpeg: T.String({ description: "Base64 编码的 JPEG，不含 data URL 前缀" }),
});

export const schemas = [
  ArtworkFrameRequest,
  ArtworkFrame,
  SpecialRef,
  Special,
  SpecialWork,
  SpecialManagement,
  SpecialEdit,
  SpecialPage,
  SpecialEpisode,
  SpecialClip,
  SpecialDetail,
  SpecialMember,
  DeleteDrafts,
  RemoveSpecialDrafts,
  SpecialInput,
  GroupMember,
  GroupInput,
  GroupInfo,
  EditionInfo,
  ReplacedEdition,
  ReplacementTarget,
  EditionCheck,
  EditionRestore,
  InspectReplacement,
  InspectAppendEdition,
  AppendEditionFile,
  SubmitAppendEdition,
  CheckReplacementName,
  SubmitReplacement,
  ReplacementFileInfo,
  ReplacementNameCheck,
  EditionTarget,
  ManagementStudio,
  ManagementStudioPage,
  DictionaryChoice,
  DictionaryChoicePage,
  PublishEdition,
  TagTopic,
  TagTopicCreate,
  TagTopicEdit,
  DictionaryEntry,
  DictionaryWrite,
  DictionaryEdit,
  ArchiveEntry,
  BrowseFacts,
  PlaybackRequest,
  PlaybackOpen,
  PlaybackPlan,
  SubtitleFile,
  SubtitleCue,
  SubtitleContent,
  SubtitleTrack,
  SubtitleList,
  SubtitleWrite,
  SubtitleRemove,
  SubtitleChoice,
  PlaybackSubtitles,
  PlaybackSession,
  PlaybackEvent,
  PlaybackAck,
  SourceNames,
  SourceCandidate,
  LookupChoice,
  SourceLookup,
  SourceProvider,
  JavdbSessionStatus,
  JavdbCookie,
  NewDraft,
  DraftJavdbUrl,
  RunLookup,
  ApplyLookup,
  BindFile,
  ImportFields,
  RevisionInput,
  ImportFileDate,
  GeneratedStills,
  GeneratedCovers,
  FillDraftMetadata,
  LocalIdentifierPreview,
  ImportEdit,
  ManualFile,
  SelectedImport,
  ImportSummary,
  ImportBatch,
  ImportBatches,
  ScanResult,
  MoveInfo,
  DirectoryView,
  DownloadDirectory,
  CreateTargetDirectory,
  TargetDirectoryResult,
  TargetPlan,
  PlanCount,
  ImportRow,
  ImportQueue,
  ErrorResponse,
  Health,
  RuntimeStatus,
  ViewerPreferences,
  Profile,
  Login,
  LoginResult,
  Category,
  CategoryVisibility,
  CategoryCreate,
  CategoryPatch,
  Person,
  PersonCreate,
  PersonPatch,
  PersonFavorite,
  RecentFranchiseInput,
  RecentFranchise,
  Franchise,
  FranchiseCreate,
  FranchisePatch,
  Media,
  DailyPicks,
  PickFilters,
  DrawInput,
  DrawResult,
  HistoryItem,
  HistoryPage,
  PlaybackVisit,
  PlaybackVisitPage,
  MediaDetail,
  MediaPatch,
  MediaStatePatch,
  Collection,
  CollectionRef,
  CollectionOption,
  MembershipChange,
  MembershipPatch,
  ManagementCollection,
  ManagementCollectionPage,
  CollectionPatch,
  CollectionCreate,
  CollectionItems,
  MediaPage,
  ManagementMedia,
  ManagementMediaPage,
  PersonPage,
  FranchisePage,
  PersonProfile,
  FranchiseProfile,
];
export type MediaDto = Static<typeof Media>;
export type MediaDetailDto = Static<typeof MediaDetail>;
export type PersonDto = Static<typeof Person>;
export type FranchiseDto = Static<typeof Franchise>;
export type CollectionDto = Static<typeof Collection>;
export type ProfileDto = Static<typeof Profile>;
export { T };
