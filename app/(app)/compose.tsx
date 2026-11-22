import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import {
  AppText,
  BubbleCard,
  Button,
  Checkbox,
  Chip,
  Counter,
  DateField,
  IconButton,
  PhotoSourceSheet,
  Screen,
  ScreenHeader,
  SegmentedControl,
  TextField,
  useToast,
} from '@/components';
import { useData } from '@/data/DataProvider';
import { CITIES, type City, STUDY_SUBJECTS, UNIVERSITIES } from '@/data/reference/tunisia';
import {
  AMENITIES,
  type Amenity,
  type Dietary,
  type NewPost,
  RENTAL_TYPES,
  type RentalType,
  STUDY_PLACES,
  type StudyPlace,
  ONLINE_PLACES,
} from '@/data/schemas';
import { useSession } from '@/features/auth';
import { reactToNewPost } from '@/features/feed/demo-activity';
import { useMe } from '@/features/profile/useMe';
import { AMENITY_ICONS } from '@/features/rent/RentalCard';
import { PLACE_ICONS } from '@/features/study/StudyCard';
import { cityLabel, useDirection } from '@/i18n';
import { radii, spacing, useTheme } from '@/theme';

type ComposeType = 'food' | 'ride' | 'general' | 'housing' | 'study';
const TYPES: { type: ComposeType; icon: keyof typeof Ionicons.glyphMap }[] = [
  { type: 'food', icon: 'restaurant' },
  { type: 'ride', icon: 'car' },
  { type: 'general', icon: 'chatbubble-ellipses' },
  { type: 'housing', icon: 'home' },
  { type: 'study', icon: 'book' },
];
const DIET: Dietary[] = ['vegetarian', 'vegan', 'halal', 'no_pork', 'gluten_free'];
const CONTRIBUTIONS = [0, 3, 5, 8, 10];
const DURATIONS = [60, 90, 120, 180];
const GENERAL_TAGS = ['question', 'tip', 'event', 'lost_found'] as const;

/** Joins a calendar day and a clock time into one ISO instant. */
function at(day: Date | null, time: Date | null): string | null {
  if (!day) return null;
  const d = new Date(day);
  if (time) d.setHours(time.getHours(), time.getMinutes(), 0, 0);
  return d.toISOString();
}

/** Floating composer: a form per post type, photos, validation, publish (shows up at once in the feed). */
export default function Compose() {
  const { t } = useTranslation();
  const dir = useDirection();
  const { colors, tones } = useTheme();
  const toast = useToast();
  const { repos } = useData();
  const me = useSession((s) => s.session?.studentId);
  const student = useMe()?.student;
  const params = useLocalSearchParams<{ type?: string }>();
  const initial = TYPES.find((x) => x.type === params.type)?.type ?? null;
  const [type, setType] = useState<ComposeType | null>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [photoSheet, setPhotoSheet] = useState(false);

  // Shared fields
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);
  const [city, setCity] = useState<City>((student?.city as City) ?? 'Tunis');
  const [spot, setSpot] = useState('');
  // Food
  const [giving, setGiving] = useState<'giveaway' | 'request'>('giveaway');
  const [dish, setDish] = useState('');
  const [portions, setPortions] = useState(2);
  const [until, setUntil] = useState<Date | null>(new Date(Date.now() + 3 * 3_600_000));
  const [diet, setDiet] = useState<Dietary[]>([]);
  // Ride
  const [rideKind, setRideKind] = useState<'offer' | 'request'>('offer');
  const [toCity, setToCity] = useState<City>((student?.homeCity as City) ?? 'Tunis');
  const [day, setDay] = useState<Date | null>(null);
  const [time, setTime] = useState<Date | null>(null);
  const [seats, setSeats] = useState(3);
  const [contribution, setContribution] = useState(0);
  // General
  const [tag, setTag] = useState<(typeof GENERAL_TAGS)[number]>('question');
  // Housing
  const [rentalType, setRentalType] = useState<RentalType>('single_room');
  const [rent, setRent] = useState('');
  const [roommates, setRoommates] = useState(1);
  const [gender, setGender] = useState<'any' | 'female' | 'male'>('any');
  const [amenities, setAmenities] = useState<Amenity[]>(['wifi']);
  const [bills, setBills] = useState(false);
  const [availableFrom, setAvailableFrom] = useState<Date | null>(new Date());
  const [nearUni, setNearUni] = useState<string | undefined>(student?.university);
  // Study
  const [subject, setSubject] = useState<string>(STUDY_SUBJECTS[0]);
  const [topic, setTopic] = useState('');
  const [place, setPlace] = useState<StudyPlace>('library');
  const [duration, setDuration] = useState(90);
  const [spots, setSpots] = useState(3);
  const [link, setLink] = useState('');

  const unisInCity = UNIVERSITIES.filter((u) => u.city === city);
  const row = [styles.chips, { flexDirection: dir.row }];
  const err = (k: string) => (errors[k] ? t(errors[k]!) : null);

  const build = (): { post: NewPost | null; errors: Record<string, string> } => {
    const e: Record<string, string> = {};
    const loc = { city, spot: spot.trim() || undefined };
    let post: NewPost | null = null;
    if (type === 'food') {
      if (giving === 'giveaway' && dish.trim().length < 2) e.dish = 'compose.errors.dish';
      if (!until || until.getTime() < Date.now()) e.until = 'compose.errors.future';
      post = {
        type: 'food',
        title:
          title.trim() ||
          (giving === 'giveaway' ? `${dish.trim()} · ${portions}` : t('compose.food.requestTitle')),
        body,
        city,
        photos,
        details: {
          kind: giving,
          dish: dish.trim() || t('compose.food.anything'),
          portions,
          pickup: loc,
          availableUntil: until?.toISOString() ?? new Date().toISOString(),
          dietary: diet,
          status: 'available',
          claimedBy: null,
        },
      };
    } else if (type === 'ride') {
      const departAt = at(day, time);
      if (!departAt) e.day = 'compose.errors.date';
      else if (Date.parse(departAt) < Date.now()) e.day = 'compose.errors.future';
      if (toCity === city) e.toCity = 'compose.errors.sameCity';
      post = {
        type: 'ride',
        title: title.trim() || `${city} → ${toCity}`,
        body,
        city,
        photos,
        details: {
          kind: rideKind,
          from: loc,
          to: { city: toCity },
          departAt: departAt ?? new Date().toISOString(),
          seatsTotal: rideKind === 'offer' ? seats : 1,
          seatsTaken: 0,
          contribution: rideKind === 'offer' ? contribution * 1000 : 0,
          status: 'open',
          passengerIds: [],
        },
      };
    } else if (type === 'general') {
      if (title.trim().length < 3) e.title = 'compose.errors.title';
      post = { type: 'general', title: title.trim(), body, city, photos, details: { tag } };
    } else if (type === 'housing') {
      const price = Number(rent.replace(/[^\d]/g, ''));
      if (!price) e.rent = 'compose.errors.rent';
      if (title.trim().length < 3) e.title = 'compose.errors.title';
      const looking = rentalType === 'looking';
      post = {
        type: 'housing',
        title: title.trim(),
        body,
        city,
        photos,
        details: {
          kind: looking
            ? 'looking'
            : rentalType === 'single_room' || rentalType === 'free_bed'
              ? 'room'
              : 'colocation',
          rentalType,
          location: loc,
          rent: price * 1000,
          billsIncluded: bills,
          roommates: looking ? 0 : roommates,
          genderPreference: gender,
          furnished: amenities.includes('furnished'),
          amenities: looking ? [] : amenities,
          availableFrom: (availableFrom ?? new Date()).toISOString(),
          nearUniversity: nearUni,
          status: 'open',
        },
      };
    } else if (type === 'study') {
      const when = at(day, time);
      if (!when) e.day = 'compose.errors.date';
      const online = ONLINE_PLACES.includes(place);
      if (online && !/^https?:\/\/\S+$/.test(link.trim())) e.link = 'compose.errors.link';
      post = {
        type: 'study',
        title: title.trim() || `${subject}${topic ? ` · ${topic}` : ''}`,
        body,
        city,
        photos,
        details: {
          kind: 'partner',
          subject,
          topic: topic.trim() || undefined,
          when: when ?? undefined,
          place: spot.trim() || undefined,
          online,
          placeType: place,
          durationMin: duration,
          spotsTotal: spots,
          memberIds: [],
          link: online ? link.trim() : undefined,
          onlineNow: true,
        },
      };
    }
    return { post, errors: e };
  };

  const publish = async () => {
    const { post, errors: e } = build();
    setErrors(e);
    if (!post || Object.keys(e).length || !me) return;
    setBusy(true);
    try {
      const created = await repos.posts.create(me, post);
      reactToNewPost(repos, me, created.id);
      toast.show(t('compose.published'), 'success');
      router.back();
    } catch {
      toast.show(t('compose.errors.invalid'), 'error');
    } finally {
      setBusy(false);
    }
  };

  if (!type) {
    return (
      <Screen edges={['top', 'bottom']}>
        <ScreenHeader back title={t('compose.title')} compact />
        <AppText variant="body">{t('compose.chooseType')}</AppText>
        {TYPES.map((x, i) => (
          <BubbleCard
            key={x.type}
            tone={(['gold', 'navy', 'slate', 'white', 'cream'] as const)[i]!}
            tail={i % 2 ? 'end' : 'start'}
            onPress={() => setType(x.type)}
            accessibilityLabel={t(`compose.types.${x.type}`)}
          >
            <View style={[styles.typeRow, { flexDirection: dir.row }]}>
              <Ionicons
                name={x.icon}
                size={26}
                color={tones[(['gold', 'navy', 'slate', 'white', 'cream'] as const)[i]!].fg}
              />
              <View style={{ flex: 1 }}>
                <AppText
                  variant="h3"
                  color={tones[(['gold', 'navy', 'slate', 'white', 'cream'] as const)[i]!].fg}
                >
                  {t(`compose.types.${x.type}`)}
                </AppText>
                <AppText
                  variant="small"
                  color={tones[(['gold', 'navy', 'slate', 'white', 'cream'] as const)[i]!].fg}
                >
                  {t(`compose.typeHints.${x.type}`)}
                </AppText>
              </View>
            </View>
          </BubbleCard>
        ))}
      </Screen>
    );
  }

  return (
    <Screen
      edges={['top', 'bottom']}
      footer={
        <Button
          label={t('compose.publish')}
          icon="paper-plane"
          size="lg"
          fullWidth
          loading={busy}
          onPress={publish}
        />
      }
    >
      <ScreenHeader back title={t(`compose.types.${type}`)} compact />

      {type === 'food' && (
        <>
          <SegmentedControl
            value={giving}
            onChange={setGiving}
            options={[
              { value: 'giveaway', label: t('compose.food.giveaway'), icon: 'gift-outline' },
              { value: 'request', label: t('compose.food.request'), icon: 'hand-left-outline' },
            ]}
          />
          {giving === 'giveaway' && (
            <TextField
              label={t('compose.food.dish')}
              value={dish}
              onChangeText={setDish}
              placeholder="Couscous, Lablabi…"
              error={err('dish')}
            />
          )}
          <Counter
            label={t('compose.food.portions')}
            value={portions}
            onChange={setPortions}
            min={1}
            max={20}
          />
          <DateField
            label={t('compose.food.until')}
            mode="time"
            value={until}
            onChange={(d) => setUntil(d)}
            error={err('until')}
          />
          <Label text={t('compose.food.diet')} />
          <View style={row}>
            {DIET.map((d) => (
              <Chip
                key={d}
                label={t(`profile.dietary.${d}`)}
                selected={diet.includes(d)}
                onPress={() => setDiet(diet.includes(d) ? diet.filter((x) => x !== d) : [...diet, d])}
              />
            ))}
          </View>
        </>
      )}

      {type === 'ride' && (
        <>
          <SegmentedControl
            value={rideKind}
            onChange={setRideKind}
            options={[
              { value: 'offer', label: t('compose.ride.offer'), icon: 'car-outline' },
              { value: 'request', label: t('compose.ride.request'), icon: 'hand-left-outline' },
            ]}
          />
        </>
      )}

      {type === 'housing' && (
        <>
          <Label text={t('rent.type')} />
          <View style={row}>
            {RENTAL_TYPES.map((r) => (
              <Chip
                key={r}
                label={t(`rent.types.${r}`)}
                selected={rentalType === r}
                onPress={() => setRentalType(r)}
              />
            ))}
          </View>
        </>
      )}

      {type === 'study' && (
        <>
          <Label text={t('compose.study.subject')} />
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={[styles.hrow, { flexDirection: dir.row }]}
          >
            {STUDY_SUBJECTS.map((s) => (
              <Chip key={s} tone="gold" label={s} selected={subject === s} onPress={() => setSubject(s)} />
            ))}
          </ScrollView>
          <TextField
            label={t('compose.study.topic')}
            value={topic}
            onChangeText={setTopic}
            placeholder={t('compose.study.topicHint')}
          />
        </>
      )}

      <TextField
        label={
          type === 'general' || type === 'housing'
            ? t('compose.fields.title')
            : `${t('compose.fields.title')} (${t('common.optional')})`
        }
        value={title}
        onChangeText={setTitle}
        maxLength={120}
        error={err('title')}
      />
      <TextField
        label={t('compose.fields.body')}
        value={body}
        onChangeText={setBody}
        multiline
        maxLength={2000}
      />

      {type === 'general' && (
        <>
          <Label text={t('compose.general.tag')} />
          <View style={row}>
            {GENERAL_TAGS.map((g) => (
              <Chip
                key={g}
                label={t(`post.generalTags.${g}`)}
                selected={tag === g}
                onPress={() => setTag(g)}
              />
            ))}
          </View>
        </>
      )}

      <Label text={type === 'ride' ? t('compose.ride.from') : t('compose.fields.city')} />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={[styles.hrow, { flexDirection: dir.row }]}
      >
        {CITIES.map((c) => (
          <Chip key={c} label={cityLabel(c)} selected={city === c} onPress={() => setCity(c)} />
        ))}
      </ScrollView>
      <TextField
        label={`${t('compose.fields.spot')} (${t('common.optional')})`}
        value={spot}
        onChangeText={setSpot}
        maxLength={80}
      />

      {type === 'ride' && (
        <>
          <Label text={t('compose.ride.to')} />
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={[styles.hrow, { flexDirection: dir.row }]}
          >
            {CITIES.map((c) => (
              <Chip key={c} label={cityLabel(c)} selected={toCity === c} onPress={() => setToCity(c)} />
            ))}
          </ScrollView>
          {err('toCity') && (
            <AppText variant="small" color={colors.danger}>
              {err('toCity')}
            </AppText>
          )}
        </>
      )}

      {(type === 'ride' || type === 'study') && (
        <View style={[styles.two, { flexDirection: dir.row }]}>
          <View style={{ flex: 1 }}>
            <DateField
              label={t('compose.fields.date')}
              value={day}
              onChange={setDay}
              minimumDate={new Date()}
              placeholder={t('signup.pickDate')}
              error={err('day')}
            />
          </View>
          <View style={{ flex: 1 }}>
            <DateField
              label={t('compose.fields.time')}
              mode="time"
              value={time}
              onChange={setTime}
              placeholder="--:--"
            />
          </View>
        </View>
      )}

      {type === 'ride' && rideKind === 'offer' && (
        <>
          <Counter label={t('compose.ride.seats')} value={seats} onChange={setSeats} min={1} max={8} />
          <Label text={t('compose.ride.contribution')} />
          <View style={row}>
            {CONTRIBUTIONS.map((c) => (
              <Chip
                key={c}
                tone="gold"
                label={c === 0 ? t('post.free') : `${c} DT`}
                selected={contribution === c}
                onPress={() => setContribution(c)}
              />
            ))}
          </View>
        </>
      )}

      {type === 'housing' && (
        <>
          <TextField
            label={rentalType === 'looking' ? t('compose.housing.budget') : t('compose.housing.rent')}
            value={rent}
            onChangeText={setRent}
            keyboardType="number-pad"
            ltr
            error={err('rent')}
          />
          {rentalType !== 'looking' && (
            <Counter
              label={t('compose.housing.roommates')}
              value={roommates}
              onChange={setRoommates}
              min={0}
              max={8}
            />
          )}
          <Label text={t('compose.housing.gender')} />
          <View style={row}>
            {(['any', 'female', 'male'] as const).map((g) => (
              <Chip
                key={g}
                label={t(`rent.gender.${g}`)}
                selected={gender === g}
                onPress={() => setGender(g)}
              />
            ))}
          </View>
          {rentalType !== 'looking' && (
            <>
              <Label text={t('rent.amenitiesTitle')} />
              <View style={row}>
                {AMENITIES.map((a) => (
                  <Chip
                    key={a}
                    icon={AMENITY_ICONS[a]}
                    label={t(`rent.amenities.${a}`)}
                    selected={amenities.includes(a)}
                    onPress={() =>
                      setAmenities(
                        amenities.includes(a) ? amenities.filter((x) => x !== a) : [...amenities, a],
                      )
                    }
                  />
                ))}
              </View>
              <Checkbox checked={bills} onChange={setBills} label={t('rent.bills')} />
            </>
          )}
          <DateField
            label={t('compose.housing.availableFrom')}
            value={availableFrom}
            onChange={setAvailableFrom}
            minimumDate={new Date()}
          />
          {unisInCity.length > 0 && (
            <>
              <Label text={t('compose.housing.near')} />
              <View style={row}>
                {unisInCity.map((u) => (
                  <Chip
                    key={u.code}
                    label={u.code}
                    selected={nearUni === u.code}
                    onPress={() => setNearUni(nearUni === u.code ? undefined : u.code)}
                  />
                ))}
              </View>
            </>
          )}
        </>
      )}

      {type === 'study' && (
        <>
          <Label text={t('compose.study.place')} />
          <View style={row}>
            {STUDY_PLACES.map((p) => (
              <Chip
                key={p}
                icon={PLACE_ICONS[p]}
                label={t(`study.places.${p}`)}
                selected={place === p}
                onPress={() => setPlace(p)}
              />
            ))}
          </View>
          {ONLINE_PLACES.includes(place) && (
            <TextField
              label={t('compose.study.link')}
              value={link}
              onChangeText={setLink}
              placeholder="https://meet.example.com/abc-defg"
              autoCapitalize="none"
              keyboardType="url"
              ltr
              error={err('link')}
            />
          )}
          <Label text={t('compose.study.duration')} />
          <View style={row}>
            {DURATIONS.map((m) => (
              <Chip
                key={m}
                label={t('study.duration', { n: m })}
                selected={duration === m}
                onPress={() => setDuration(m)}
              />
            ))}
          </View>
          <Counter label={t('compose.study.spots')} value={spots} onChange={setSpots} min={1} max={10} />
        </>
      )}

      <Label text={t('compose.fields.photos')} />
      <View style={[styles.photos, { flexDirection: dir.row }]}>
        {photos.map((uri) => (
          <View key={uri} style={[styles.photo, { borderColor: colors.border }]}>
            <Image source={{ uri }} style={StyleSheet.absoluteFill} accessibilityIgnoresInvertColors />
            <View style={styles.remove}>
              <IconButton
                icon="close"
                label={t('photo.remove')}
                size={30}
                onPress={() => setPhotos(photos.filter((p) => p !== uri))}
              />
            </View>
          </View>
        ))}
        {photos.length < 4 && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('photo.add')}
            onPress={() => setPhotoSheet(true)}
            style={[
              styles.photo,
              styles.addPhoto,
              { borderColor: colors.divider, backgroundColor: colors.surface },
            ]}
          >
            <Ionicons name="camera-outline" size={28} color={colors.textMuted} />
          </Pressable>
        )}
      </View>
      <PhotoSourceSheet
        visible={photoSheet}
        onClose={() => setPhotoSheet(false)}
        onPicked={(uri) => setPhotos((p) => [...p, uri].slice(0, 4))}
        options={{ aspect: [4, 3] }}
      />
    </Screen>
  );
}

function Label({ text }: { text: string }) {
  return <AppText variant="bodyBold">{text}</AppText>;
}

const styles = StyleSheet.create({
  chips: { flexWrap: 'wrap', gap: spacing.sm },
  hrow: { gap: spacing.sm },
  typeRow: { alignItems: 'center', gap: spacing.md },
  two: { gap: spacing.md },
  photos: { flexWrap: 'wrap', gap: spacing.sm },
  photo: { width: 90, height: 90, borderRadius: radii.sm, overflow: 'hidden', borderWidth: 1 },
  addPhoto: { borderStyle: 'dashed', borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  remove: { position: 'absolute', top: 2, end: 2 },
});
