# Səda · Dərs studiyası

Səda Azərbaycan dilində dərs səsini mətnə çevirir, danışanları səs oxşarlığına görə qruplaşdırır və müəllim kimi qeyd olunan hissələr üzrə hesabat hazırlayır. API açarına ehtiyac yoxdur.

## Render-də pulsuz brauzer versiyası

Render üçün **Static Site** seçilir. Node.js 22.12+ və ya 24, npm və curl lazımdır. Saytın qurulma əmri `npm ci && npm run build:browser`, yayımlanan qovluq `dist`, budaq `main` olmalıdır. Server prosesi, xarici API açarı və ödənişli hesablama planı lazım deyil. Render-in trafik və qurma dəqiqələri limitlərinə diqqət edin.

Lokal sınaq üçün `npm ci`, sonra `npm run dev:browser` işlədin. İlk qurulmada `prepare-browser.mjs` səs aşkarlama və müqayisə modellərini endirib SHA-256 ilə yoxlayır. Eyni interfeysin iki iş rejimi var.

| Xüsusiyyət | Brauzer versiyası (Render) | Alternativ Python versiyası |
| --- | --- | --- |
| Emal | Web Worker, WebAssembly, ONNX Runtime Web | FastAPI, CTranslate2, ONNX Runtime |
| Nitqin tanınması | Whisper Small AZ Q5 | Whisper Turbo AZ |
| Səs və profil | İstifadəçinin cihazından çıxmır | Öz serverinizdə emal edilir |
| Yaddaş | Brauzerdə IndexedDB | Brauzerdə IndexedDB |

Brauzer versiyası ilk transkripsiya üçün təxminən 175 MB [Whisper Small AZ Q5](https://huggingface.co/mirza234/azerbaijani-whisper-small-ggml) çəkilərini birbaşa Hugging Face-dən endirir. Səs modelləri və mühərrikləri ilə ümumi ilkin endirmə təxminən 220 MB təşkil edir. Brauzer icazə verdikdə çəkilər keşə yazılır. Səs və profil model saytına göndərilmir. Sürət cihazdan asılıdır. Uzun yazılar, xüsusən telefonlarda, yaddaş həddinə çata bilər. Kompüterdə yeni Chrome və qısa WAV/MP3 faylı ilə başlamaq məsləhətdir. Brauzer özünün aça bildiyi audio formatlarını oxuyur. Səs emalı üçün səhifəni açıq saxlayın.

## Alternativ server versiyası üçün quraşdırma

Linux x86-64, Python 3.12, Node.js 22.12+ və ya 24, 8 GB operativ yaddaş və ən azı 5 GB boş disk sahəsi tövsiyə olunur. İlkin quraşdırma zamanı modellər üçün təxminən 1,65 GB endirilir. Model faylları ZIP arxivinə daxil deyil. Quraşdırmadan sonra sayt internetə çıxışı olmayan lokal kompüterdə də işləyə bilər.

Arxivi açın və Seda qovluğunda aşağıdakı əmrləri icra edin.

```bash
python3.12 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python setup_models.py
npm ci
npm run build
python -m uvicorn server:app --host 127.0.0.1 --port 3000 --no-access-log
```

Windows PowerShell üçün ilk iki əmrin əvəzinə bunları işlədin.

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\Activate.ps1
```

Brauzerdə http://localhost:3000 ünvanını açın. Başqa cihazdan mikrofonla işləmək üçün etibarlı HTTPS lazımdır. /api/health səhifəsində voice və az hazır olduqda true göstərilir. İnterfeys kodunu dəyişdikdən sonra npm run build əmrini yenidən icra edin. Python kodu dəyişəndə serveri yenidən başladın. Emal növbəsi prosesin yaddaşında olduğuna görə bir Uvicorn prosesi istifadə edin.

Alternativ quraşdırma üçün Dockerfile da var.

```bash
docker build -t seda .
docker run --rm -p 127.0.0.1:3000:3000 seda
```

## İstifadə

1. Nümunə rejimində beş süni səsləndirilmiş mini dərs var. Mətnlər əvvəlcədən yazılıb. Səsi dinləyin, danışanları dəyişin və ya nümunələri gizlədin. İlk şəxsi dərs saxlananda nümunələr avtomatik ayrılır. Profil və ayarlardan nümunə rejiminə qayıda bilərsiniz.
2. “Səs profili” bölməsində yalnız öz səsinizi, sakit mühitdə, mümkün qədər dərsdəki mikrofonla yazın. 20–30 saniyə fasiləsiz nümunə tövsiyə olunur. Ən az 7 saniyə nitq tələb olunur. Yüklənən nümunə 20 MB və 2 dəqiqə ilə məhduddur.
3. “Dərsi başlat” və ya “Fayl yüklə” düyməsinə basın. İştirakçıların razılığını alın. İstəyə görə fənni və vergüllə ayrılmış dərs planını əlavə edin. Hazır fayl həddi 240 MB və 2 saatdır. MP3, WAV, M4A, WEBM və səsli MP4 dəstəklənir. Brauzerdə dinləmə imkanı kodekdən asılıdır.
4. Mikrofon səsi 16 kHz mono kimi 10–18 saniyəlik bloklarla növbəyə göndərilir. Mətn hissələrlə görünür. Uzun dərslərdə və CPU zəif olduqda emal dərsin özündən daha uzun çəkə bilər. Emal bitənədək səhifəni açıq saxlayın. Yazını bitirdikdən sonra emal gedərkən səsin ayrıca surətini yükləmək olar.
5. Səs profili olmadıqda vaxt düymələri ilə hissələri dinləyib müəllimin səs qrupunu seçin. Hər hissənin danışanını ayrıca dəyişə bilərsiniz. Qələm işarəsi ilə səhv sözləri düzəldin. İki danışan eyni hissədədirsə, kursoru qoyub “Böl” düyməsinə basın və vaxtı tənzimləyin.
6. “Yalnız müəllim” rejimi həmin vaxt aralıqlarını dinlədir. Eyni vaxtda danışmış iki səsdən birini fiziki olaraq təmizləmir. Transkript, xülasə, müəllim mətni, SRT subtitrləri və çap görünüşü mövcuddur. PDF üçün “İxrac et” menyusundan hesabatı açıb brauzerdə “PDF kimi saxla” seçin.

## Hesablama və məhdudiyyətlər

- Silero VAD nitqli vaxtları tapır. WeSpeaker ResNet34-LM səs parçalarını 256 ölçülü vektorlarla təsvir edir. Oxşarlıq hədləri engine.py faylında göstərilib. Onlar ehtimal göstəricisi deyil. Eyni adam fərqli qruplara düşə bilər. “Digər səs” avtomatik olaraq tələbə hesab edilmir.
- Brauzerdə Whisper Small AZ, server variantında isə Whisper Turbo AZ istifadə olunur. Terminlər, qısa suallar, uzaqdan gələn və üst-üstə düşən səslər səhv tanına bilər. Çoxsəsli otaqda yaxa mikrofonu istifadə edin.
- src/data.js faylındakı report funksiyası müəllim kimi işarələnən ən az 20 söz olduqda struktur, nümunələr, sual və tapşırıqlar, temp, cümlə uzunluğu və könüllü plan uyğunluğunu qiymətləndirir. Hər göstəricinin izahı nəticə səhifəsində açılır. Plan uyğunluğu ifadə axtarışı ilə hesablanır. Xülasə tez-tez işlənən sözlərə görə seçilmiş cümlələrdir. Bal pedaqoji keyfiyyəti elmi şəkildə təsdiqləmir. Təkbaşına qiymətləndirmə, işə qəbul və intizam qərarları üçün istifadə etməyin.

## Məlumatların qorunması

Brauzerin IndexedDB bazasında dərslər, fayllar, ayarlar və könüllü səs profili saxlanılır. Brauzerin sayt məlumatlarını sildikdə bunlar da silinir. Dərslərin ehtiyat surətlərini ixrac edin. Yalnız Python variantında səs və aktiv profil işləyən serverə göndərilir. Audio müvəqqəti faylı oxunduqdan sonra bağlanır. Nəticələr qəbul ediləndə silinir. Əlaqə kəsilərsə aktiv olmayan sorğular təxminən 10 dəqiqədən sonra təmizlənir.

Python variantı şəxsi istifadə və yarış nümayişi üçündür. Açıq internetə çıxarmazdan əvvəl giriş nəzarəti, HTTPS, istifadəçi üzrə limitlər və universitetin məlumatların saxlanması qaydalarını tətbiq edin. /seda.zip mənbə kodunu, dizaynı və nümunələri təqdim edir. Şəxsi səs və dərslər bu arxivə daxil edilmir.

## Mənbələr

- [Whisper Turbo AZ](https://huggingface.co/hasan0v/whisper-turbo-az-ct2) və [faster-whisper](https://github.com/SYSTRAN/faster-whisper)
- [WeSpeaker](https://github.com/wenet-e2e/wespeaker), [sherpa-onnx model arxivi](https://github.com/k2-fsa/sherpa-onnx/releases/tag/speaker-recongition-models) və [Silero VAD](https://github.com/snakers4/silero-vad)
- Mini dərslərin səsi [AZ SARA TTS ONNX](https://huggingface.co/olegphenomenon/AZ_SARA-TTS-ONNX) ilə sintez olunub. İkinci səs tembr və sürət fərqi ilə simulyasiya olunub.
- İnterfeys React, Vite, Lucide və Inter istifadə edir. Bakı illüstrasiyası bu layihə üçün yaradılıb.
