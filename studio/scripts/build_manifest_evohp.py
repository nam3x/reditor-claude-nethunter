#!/usr/bin/env python3
"""Storyboard "Evolusi HP" (16:9, VO 8:21) -> manifest.evohp.json.
Gaya: "Evolusi per Era" — palet berganti per era: retro (1876–1989), lcd (1990–2006), glass (2007–sekarang).
er = preset adegan di src/era/EraScene.tsx. clips[].at = kata (token) saat klip mulai tampil.
"""
import json, os

F = lambda i: f"evohp/f/{i}.mp4"          # footage stok (Pixabay) hasil transcode 1080p30
I = lambda n: f"evohp/img/{n}.jpg"          # foto Wikimedia Commons
HERE = os.path.dirname(os.path.abspath(__file__))
PUB = os.path.join(HERE, "..", "public")


def img(*names):
    """pakai foto pertama yang tersedia (unduhan Commons bisa gagal karena rate limit)."""
    for n in names:
        if os.path.exists(os.path.join(PUB, I(n))):
            return I(n)
    return I(names[-1])


def apollo_clip():
    return "evohp/f/apollo.mp4" if os.path.exists(os.path.join(PUB, "evohp/f/apollo.mp4")) else F(143598)


S = []


def sc(id, era, er, cap, anchor=None, **kw):
    d = {"id": id, "era": era, "er": er, "visualType": "era", "captionText": cap}
    if anchor:
        d["anchor"] = anchor
    d.update(kw)
    S.append(d)


# ---------------- HOOK ----------------
sc("s01-harga", "retro", "price", "HP genggam pertama yang dijual harganya hampir empat ribu dolar.",
   image=img("dynatac_1", "dynatac_5"), stamp="1984", energy="T3", highlight=True)
sc("s02-baterai", "retro", "battery", "Baterainya? Cuma kuat buat ngobrol setengah jam.", "baterainya cuma kuat", energy="T2")
sc("s03-bantal", "glass", "foot", "Sekarang, benda yang sama tidur di samping bantalmu setiap malam.", "sekarang benda yang",
   clips=[{"src": F(151297)}, {"src": F(202987), "at": "bantalmu"}])
sc("s04-80th", "glass", "foot", "Dalam waktu kurang dari delapan puluh tahun, HP berubah dari barang aneh seberat koper, jadi benda yang hampir tidak pernah lepas dari tangan kita.",
   "dalam waktu kurang", clips=[{"src": F(31140), "in": 2}, {"src": F(736), "at": "jadi"}], stamp="< 80 TAHUN")
sc("s05-kejutan", "glass", "foot", "Perjalanannya penuh kejutan: ada telepon yang harus dipasang di bagasi mobil, ada pesan pertama yang isinya ucapan Natal, dan ada satu HP yang terjual lebih dari dua ratus lima puluh juta unit.",
   "perjalanannya penuh kejutan", clips=[{"src": F(31139)}, {"src": F(6646), "at": "pesan"}, {"src": F(387303), "at": "dan"}],
   chips=[{"t": "36 kg di bagasi", "at": "telepon"}, {"t": "SMS: Merry Christmas", "at": "pesan"}, {"t": "250 juta unit", "at": "250"}])
sc("s06-akhir", "glass", "foot", "Dan di akhir video, ada satu perbandingan yang bakal bikin kamu melihat HP di tanganmu dengan cara yang benar-benar berbeda.",
   "dan di akhir", clips=[{"src": F(143598)}, {"src": F(204527), "at": "melihat"}], label="Tunggu sampai akhir")
sc("s07-mundur", "retro", "rewind", "Jadi, ayo kita mundur ke awal.", "jadi ayo kita", energy="T2")

# ---------------- ERA 1: TERIKAT KABEL ----------------
sc("s08-bell", "retro", "photo", "Tahun seribu delapan ratus tujuh puluh enam, Alexander Graham Bell mendapat paten telepon listrik di Amerika.",
   "tahun 1876 alexander", image=img("bell_1"), stamp="1876", label="Alexander Graham Bell", chapter="ERA 1 · TERIKAT KABEL")
sc("s09-kabel", "retro", "foot", "Selama hampir seratus tahun setelahnya, telepon selalu terikat kabel di dinding.", "selama hampir 100",
   clips=[{"src": F(119507)}, {"src": F(257351), "at": "terikat"}])
sc("s10-datang", "retro", "foot", "Mau menelepon? Kamu yang harus datang ke teleponnya, bukan sebaliknya.", "mau menelepon kamu",
   clips=[{"src": F(130878), "in": 10}])
sc("s11-tanya", "retro", "foot", "Lalu orang mulai bertanya: bagaimana kalau telepon bisa ikut ke mana pun kita pergi?", "lalu orang mulai",
   clips=[{"src": F(1023)}], label="Bagaimana kalau telepon ikut ke mana pun?")
sc("s12-stlouis", "retro", "map", "Jawaban pertamanya muncul di Saint Louis, Amerika Serikat, pada tujuh belas Juni seribu sembilan ratus empat puluh enam.",
   "jawaban pertamanya muncul", place="Saint Louis, AS", date="17 JUNI 1946", pin=[0.46, 0.44])
sc("s13-mts", "retro", "foot", "Namanya Mobile Telephone Service, layanan telepon untuk mobil.", "namanya mobile telephone",
   clips=[{"src": F(31136)}], label="Mobile Telephone Service")
sc("s14-36kg", "retro", "weight", "Masalahnya, peralatannya seberat tiga puluh enam kilogram. Tiga puluh enam kilo. Hampir sama dengan dua galon air isi penuh.",
   "masalahnya peralatannya seberat", energy="T3", highlight=True)
sc("s15-bagasi", "retro", "foot", "Telepon itu tidak digenggam. Ia dipasang di bagasi mobil.", "telepon itu tidak",
   clips=[{"src": F(31140), "in": 12}], label="Dipasang di bagasi mobil")
sc("s16-mobil", "retro", "foot", "Jadi telepon bergerak saat itu artinya: mobilnya yang bergerak, bukan teleponnya.", "jadi telepon bergerak",
   clips=[{"src": F(31139), "in": 6}])

# ---------------- ERA 2: PANGGILAN 1973 ----------------
sc("s17-nekat", "retro", "foot", "Tapi semuanya berubah karena satu panggilan nekat di trotoar New York.", "tapi semuanya berubah",
   clips=[{"src": F(1044)}], chapter="ERA 2 · PANGGILAN NEKAT", highlight=True)
sc("s18-1973", "retro", "date", "Tiga April, seribu sembilan ratus tujuh puluh tiga.", "3 april 1973", big="3 APRIL 1973", small="New York", highlight=True)
sc("s19-cooper", "retro", "photo", "Martin Cooper, insinyur Motorola, berdiri di trotoar New York sambil memegang benda sebesar batu bata.",
   "martin cooper insinyur", image=img("dynatac_4"), label="Martin Cooper · Motorola", highlight=True)
sc("s20-saingan", "retro", "foot", "Ia menekan nomor, lalu menelepon saingannya sendiri: Joel Engel, kepala Bell Labs.", "ia menekan nomor",
   clips=[{"src": F(6590)}], label="Joel Engel · Bell Labs", highlight=True)
sc("s21-quote", "retro", "quote", "Kalimatnya kira-kira begini: Joel, ini Marty. Aku meneleponmu dari ponsel. Ponsel sungguhan, yang bisa digenggam.",
   "kalimatnya kirakira begini", quote=["Joel, ini Marty.", "Aku meneleponmu dari ponsel.", "Ponsel sungguhan, yang bisa digenggam."],
   at=["joel", "aku", "ponsel"], highlight=True)
sc("s22-joel", "retro", "foot", "Bayangkan jadi Joel. Kamu sedang berlomba membuat ponsel, lalu sainganmu menelepon cuma untuk bilang dia sudah duluan.",
   "bayangkan jadi joel", clips=[{"src": F(86866)}, {"src": F(204421), "at": "sainganmu"}], highlight=True)
sc("s23-spek", "retro", "spec", "Ponsel itu beratnya sekitar satu koma satu kilogram, dan tingginya hampir tiga puluh sentimeter.",
   "ponsel itu beratnya", image=img("dynatac_5"), rows=[{"k": "Berat", "v": "±1,1 kg", "at": "beratnya"}, {"k": "Tinggi", "v": "±30 cm", "at": "tingginya"}])
sc("s24-tokyo", "retro", "foot", "Enam tahun kemudian, tahun seribu sembilan ratus tujuh puluh sembilan, perusahaan Jepang NTT meluncurkan jaringan seluler komersial pertama di dunia, dimulai dari Tokyo.",
   "6 tahun kemudian", clips=[{"src": F(256109)}, {"src": F(167404), "at": "tokyo"}], stamp="1979", label="NTT · jaringan seluler komersial pertama")
sc("s25-dynatac", "retro", "photo", "Lalu tahun seribu sembilan ratus delapan puluh empat, versi jualannya akhirnya hadir: Motorola DynaTAC delapan ribu X.",
   "lalu tahun 1984", image=img("dynatac_1", "dynatac_5"), stamp="1984", label="Motorola DynaTAC 8000X")
sc("s26-harga", "retro", "spec", "Harganya tiga ribu sembilan ratus sembilan puluh lima dolar. Mengisi dayanya sekitar sepuluh jam. Waktu bicaranya? Cuma tiga puluh menit.",
   "harganya 3995 dolar", image=img("dynatac_1", "dynatac_5"),
   rows=[{"k": "Harga", "v": "$3.995", "at": "harganya"}, {"k": "Isi daya", "v": "±10 jam", "at": "mengisi"}, {"k": "Waktu bicara", "v": "30 menit", "at": "waktu"}])
sc("s27-cas", "retro", "charge", "Sepuluh jam mengecas, untuk setengah jam ngobrol.", "10 jam mengecas", energy="T2")
sc("s28-bata", "retro", "photo", "Karena bentuknya, orang menjulukinya brick phone. HP batu bata.", "karena bentuknya orang",
   image=img("dynatac_5"), label="Brick phone", tag="HP BATU BATA", tagAt="batu")
sc("s29-status", "retro", "foot", "Nah, di sinilah anehnya: HP pertama bukan alat untuk semua orang. Ia simbol status.", "nah di sinilah",
   clips=[{"src": F(10836)}, {"src": F(42489), "at": "ia"}], tag="SIMBOL STATUS", tagAt="simbol")

# ---------------- ERA 3: INDONESIA ----------------
sc("s30-indonesia", "lcd", "chapterMap", "Di Indonesia, kisahnya punya babak sendiri.", "di indonesia kisahnya", chapter="ERA 3 · INDONESIA")
sc("s31-batam", "lcd", "map", "Pada malam tahun baru seribu sembilan ratus sembilan puluh empat, BTS pertama jaringan GSM Telkomsel dipasang di Batam.",
   "pada malam tahun", place="Batam", date="MALAM TAHUN BARU 1994", pin=[0.30, 0.42], idmap=True, note="BTS GSM pertama")
sc("s32-telkomsel", "lcd", "foot", "Layanannya diuji coba di Batam, lalu perusahaannya, Telkomsel, resmi lahir pada dua puluh enam Mei seribu sembilan ratus sembilan puluh lima.",
   "layanannya diuji coba", clips=[{"src": F(129409)}, {"src": F(38944), "at": "lalu"}], stamp="26 MEI 1995", stampAt="lalu")
sc("s33-halo", "lcd", "simcard", "Produk pertamanya adalah kartu Halo, layanan pascabayar.", "produk pertamanya adalah", title="kartu Halo", sub="layanan pascabayar")
sc("s34-jakarta", "lcd", "foot", "Jakarta sendiri baru kebagian layanan Telkomsel pada Mei seribu sembilan ratus sembilan puluh enam.", "jakarta sendiri baru",
   clips=[{"src": F(163786)}], stamp="MEI 1996")
sc("s35-ortu", "lcd", "foot", "Coba tanya orang tuamu. Mungkin mereka ingat masa ketika punya HP berarti kamu orang penting, dan setiap menit menelepon terasa mahal.",
   "coba tanya orang", clips=[{"src": F(204421), "in": 6}, {"src": F(86866), "in": 3, "at": "setiap"}])
sc("s36-fungsi", "lcd", "foot", "Tapi HP saat itu masih punya satu fungsi: menelepon. Sampai sebuah pesan pendek mengubah cara kita bicara.", "tapi hp saat",
   clips=[{"src": F(42408)}, {"src": F(348444), "at": "sampai"}])

# ---------------- ERA 4: SMS & SIMON ----------------
sc("s37-1992", "lcd", "date", "Tiga Desember seribu sembilan ratus sembilan puluh dua, di Inggris.", "3 desember 1992", big="3 DESEMBER 1992", small="Inggris", chapter="ERA 4 · PESAN PENDEK")
sc("s38-papworth", "lcd", "foot", "Seorang insinyur bernama Neil Papworth mengirim SMS pertama di dunia lewat jaringan Vodafone.", "seorang insinyur bernama",
   clips=[{"src": F(3188)}], label="Neil Papworth · Vodafone")
sc("s39-sms", "lcd", "sms", "Ia mengetiknya dari komputer, dan pesannya masuk ke HP milik Richard Jarvis. Isinya cuma dua kata: Merry Christmas.",
   "ia mengetiknya dari", to="Richard Jarvis", msg="Merry Christmas", typeAt="isinya", highlight=True)
sc("s40-budaya", "lcd", "foot", "Pesan sependek itu melahirkan budaya baru: singkatan, emotikon, dan kebiasaan memadatkan kalimat supaya muat satu pesan.",
   "pesan sependek itu", clips=[{"src": F(387303)}, {"src": F(348444), "at": "kebiasaan"}],
   chips=[{"t": "otw", "at": "singkatan"}, {"t": ":-)", "at": "emotikon"}, {"t": "160 karakter", "at": "kebiasaan"}])
sc("s41-simon", "lcd", "photo", "Dua tahun kemudian, tahun seribu sembilan ratus sembilan puluh empat, IBM merilis Simon. Layarnya sudah layar sentuh, lengkap dengan pena stylus.",
   "dua tahun kemudian", image=img("simon_0", "simon_1"), stamp="1994", label="IBM Simon")
sc("s42-simon2", "lcd", "spec", "Banyak orang sekarang menyebutnya smartphone sejati pertama. Tapi baterainya hanya tahan sekitar satu jam, dan ia cuma terjual sekitar lima puluh ribu unit.",
   "banyak orang sekarang", image=img("simon_0", "simon_1"),
   rows=[{"k": "Layar sentuh", "v": "+ stylus", "at": "smartphone"}, {"k": "Baterai", "v": "±1 jam", "at": "baterainya"}, {"k": "Terjual", "v": "±50.000 unit", "at": "terjual"}])
sc("s43-belum", "lcd", "kinetic", "Dunia ternyata belum siap.", "dunia ternyata belum", big="DUNIA BELUM SIAP.", energy="T2")

# ---------------- ERA 5: NOKIA ----------------
sc("s44-ular", "lcd", "photo", "Yang siap justru HP sederhana yang baterainya awet berhari-hari, dan punya seekor ular.", "yang siap justru",
   image=img("n6110_0"), chapter="ERA 5 · RAJA NOKIA", tag="BATERAI BERHARI-HARI", tagAt="baterainya")
sc("s45-snake", "lcd", "snake", "Tahun seribu sembilan ratus sembilan puluh delapan, game Snake dipasang di Nokia enam ribu seratus sepuluh. Hanya ular, titik makanan, dan layar monokrom. Tapi jutaan orang ketagihan.",
   "tahun 1998 game", stamp="1998", label="Snake · Nokia 6110", highlight=True)
sc("s46-3310", "lcd", "photo", "Lalu tahun dua ribu, lahirlah sebuah legenda: Nokia tiga tiga satu nol. Ia terkenal tahan banting, baterainya awet, dan ada game Snake dua di dalamnya.",
   "lalu tahun 2000", image=img("n3310_2"), stamp="2000", label="Nokia 3310", highlight=True)
sc("s47-126jt", "lcd", "sales", "Bersama saudaranya, Nokia tiga tiga tiga nol, ia terjual seratus dua puluh enam juta unit.", "bersama saudaranya nokia",
   bars=[{"k": "Nokia 3310 + 3330", "v": 126, "at": "terjual"}], unit="juta unit", highlight=True)
sc("s48-batu", "lcd", "photo", "Sampai sekarang, internet masih bercanda bahwa HP ini tidak bisa dihancurkan.", "sampai sekarang internet",
   image=img("n3310_5"), tag="TIDAK BISA DIHANCURKAN?", tagAt="tidak")
sc("s49-juara", "lcd", "kinetic", "Tapi juaranya bukan dia.", "tapi juaranya bukan", big="TAPI JUARANYA BUKAN DIA.", energy="T2", highlight=True)
sc("s50-1100", "lcd", "sales", "HP terlaris sepanjang masa adalah Nokia seribu seratus, yang terjual lebih dari dua ratus lima puluh juta unit.",
   "hp terlaris sepanjang", bars=[{"k": "Nokia 3310 + 3330", "v": 126, "at": "hp"}, {"k": "Nokia 1100", "v": 250, "at": "terjual", "plus": True}],
   unit="juta unit", image=img("n1100_0", "n1100_1"), energy="T3", highlight=True)
sc("s51-hijau", "lcd", "photo", "Kecil, sederhana, layarnya hijau, dan mungkin salah satunya pernah ada di rumahmu.", "kecil sederhana layarnya",
   image=img("n1100_0", "n1100_1"), label="Nokia 1100", highlight=True)

# ---------------- ERA 6: KAMERA & FESYEN ----------------
sc("s52-mata", "lcd", "foot", "Sementara itu, di Jepang, sesuatu yang lebih besar sedang terjadi. HP mulai punya mata.", "sementara itu di",
   clips=[{"src": F(181114)}, {"src": F(8255), "at": "hp"}], chapter="ERA 6 · KAMERA & GAYA")
sc("s53-vp210", "lcd", "photo", "Mei seribu sembilan ratus sembilan puluh sembilan, Kyocera merilis VP dua ratus sepuluh di Jepang, HP pertama yang dijual dengan kamera berwarna.",
   "mei 1999 kyocera", image=img("vp210_0", "jsh04_0"), stamp="MEI 1999", label="Kyocera VP-210")
sc("s54-jsh04", "lcd", "photo", "Tak lama kemudian, Sharp membuat J SH nol empat, HP berkamera pertama yang lengkap dengan jaringannya, dipasarkan oleh J Phone.",
   "tak lama kemudian", image=img("jsh04_0"), label="Sharp J-SH04 · J-Phone")
sc("s55-kirim", "lcd", "foot", "Untuk pertama kalinya, kamu bisa memotret sesuatu lalu langsung mengirimnya.", "untuk pertama kalinya",
   clips=[{"src": F(8255), "in": 6}, {"src": F(64594), "at": "lalu"}])
sc("s56-kebiasaan", "lcd", "foot", "Dari sinilah lahir kebiasaan yang kita lakukan setiap hari: memotret makanan, swafoto, dan mengirim foto ke grup keluarga.",
   "dari sinilah lahir", clips=[{"src": F(2339)}, {"src": F(146063), "at": "swafoto"}, {"src": F(174004), "at": "mengirim"}])
sc("s57-fesyen", "lcd", "foot", "Setelah itu, HP berubah jadi barang fesyen.", "setelah itu hp", clips=[{"src": F(241224)}])
sc("s58-razr", "lcd", "photo", "Tahun dua ribu empat, Motorola Razr V tiga hadir: tipis, bisa dilipat, dan berkilau seperti logam.", "tahun 2004 motorola",
   image=img("razr_2"), stamp="2004", label="Motorola Razr V3")
sc("s59-130jt", "lcd", "photo", "Banyak media menyebut penjualannya sekitar seratus tiga puluh juta unit.", "banyak media menyebut",
   image=img("razr_5"), tag="±130 JUTA UNIT", tagAt="130")
sc("s60-gaya", "lcd", "foot", "Orang membeli HP bukan cuma karena fungsinya, tapi karena gayanya.", "orang membeli hp",
   clips=[{"src": F(174009)}, {"src": F(174005), "at": "tapi"}])
sc("s61-tombol", "lcd", "buttons", "Tapi semua HP itu masih punya satu kesamaan: tombol. Dan seseorang ingin menghapusnya.", "tapi semua hp",
   eraseAt="menghapusnya", energy="T2")

# ---------------- ERA 7: LAYAR SENTUH ----------------
sc("s62-iphone", "glass", "photo", "Sembilan Januari dua ribu tujuh. Steve Jobs naik ke panggung Macworld dan memperkenalkan iPhone. Tanpa keyboard fisik.",
   "9 januari 2007", image=img("iphone_6"), stamp="9 JANUARI 2007", label="Macworld 2007", chapter="ERA 7 · LAYAR SENTUH")
sc("s63-jari", "glass", "foot", "Satu layar besar, satu tombol, dan jari sebagai alatnya.", "satu layar besar", clips=[{"src": F(6945)}])
sc("s64-499", "glass", "photo", "iPhone mulai dijual di Amerika pada dua puluh sembilan Juni dua ribu tujuh, seharga empat ratus sembilan puluh sembilan dolar dengan kontrak dua tahun.",
   "iphone mulai dijual", image=img("iphone_1"), stamp="29 JUNI 2007", tag="$499 · KONTRAK 2 TAHUN", tagAt="seharga")
sc("s65-android", "glass", "photo", "Setahun kemudian, Oktober dua ribu delapan, HTC Dream, yang juga dikenal sebagai T Mobile G satu, menjadi HP pertama yang dijual dengan Android.",
   "setahun kemudian oktober", image=img("htc_4"), stamp="OKTOBER 2008", label="HTC Dream · T-Mobile G1")
sc("s66-aplikasi", "glass", "foot", "Dari dua sistem inilah lahir dunia aplikasi yang kita kenal sekarang.", "dari dua sistem", clips=[{"src": F(64594), "in": 5}])
sc("s67-online", "glass", "foot", "Ojek online, belanja online, mobile banking, sampai video pendek.", "ojek online belanja",
   clips=[{"src": F(21115)}, {"src": F(174009), "in": 4, "at": "belanja"}, {"src": F(204306), "at": "mobile"}, {"src": F(183448), "at": "sampai"}])
sc("s68-saku", "glass", "foot", "HP berhenti jadi alat untuk menelepon saja. Ia jadi dompet, peta, kamera, kantor, dan bioskop di dalam saku.", "hp berhenti jadi",
   clips=[{"src": F(115465)}],
   chips=[{"t": "dompet", "at": "dompet"}, {"t": "peta", "at": "peta"}, {"t": "kamera", "at": "kamera"}, {"t": "kantor", "at": "kantor"}, {"t": "bioskop", "at": "bioskop"}])
sc("s69-fold", "glass", "photo", "Tahun dua ribu sembilan belas, Samsung merilis Galaxy Fold, smartphone dengan layar yang bisa dilipat seperti buku.",
   "tahun 2019 samsung", image=img("fold_1"), stamp="2019", label="Samsung Galaxy Fold")
sc("s70-lipat", "glass", "compare", "Bentuk lipat kembali lagi, seperti zaman Razr, tapi kali ini seluruhnya layar.", "bentuk lipat kembali",
   left={"image": img("razr_2"), "k": "2004"}, right={"image": img("fold_1"), "k": "2019", "at": "kali"})

# ---------------- ERA 8: INDONESIA REKOR ----------------
sc("s71-arti", "glass", "kinetic", "Nah, sekarang pertanyaannya: apa artinya semua ini buat kita?", "nah sekarang pertanyaannya",
   big="APA ARTINYA BUAT KITA?", chapter="ERA 8 · KITA HARI INI")
sc("s72-605", "glass", "chart", "Menurut laporan State of Mobile dua ribu dua puluh empat dari data dot ai, orang Indonesia rata-rata memakai perangkat mobile enam koma nol lima jam sehari sepanjang dua ribu dua puluh tiga.",
   "menurut laporan state", value=6.05, valueAt="6,05", energy="T3", highlight=True)
sc("s73-tertinggi", "glass", "chart", "Itu yang tertinggi di dunia. Indonesia jadi satu-satunya negara yang melewati enam jam per hari.", "itu yang tertinggi",
   value=6.05, line=6, rank=True, highlight=True)
sc("s74-jam", "glass", "clock", "Coba hitung. Kalau kamu tidur delapan jam, berarti lebih dari sepertiga waktu bangunmu habis di layar.", "coba hitung kalau",
   sleepAt="tidur", screenAt="sepertiga", highlight=True)
sc("s75-buka", "glass", "foot", "Kita membuka HP saat bangun tidur, saat makan, saat menunggu, bahkan saat sedang ngobrol dengan orang lain.", "kita membuka hp",
   clips=[{"src": F(151295)}, {"src": F(172686), "at": "makan"}, {"src": F(3616), "at": "menunggu"}, {"src": F(130213), "at": "bahkan"}], highlight=True)
sc("s76-genggam", "glass", "foot", "Benda yang dulu seberat tiga puluh enam kilo dan cuma bisa dipasang di mobil, sekarang hampir tidak pernah lepas dari genggaman.",
   "benda yang dulu", clips=[{"src": F(31140), "in": 18}, {"src": F(202987), "in": 5, "at": "sekarang"}])

# ---------------- ERA 9: APOLLO ----------------
sc("s77-tunggu", "glass", "kinetic", "Tapi tunggu. Ada satu perbandingan yang jauh lebih gila.", "tapi tunggu ada", big="TAPI TUNGGU…", energy="T2", highlight=True)
sc("s78-bulan", "glass", "foot", "Tahun seribu sembilan ratus enam puluh sembilan, manusia pertama kali mendarat di Bulan.", "tahun 1969 manusia",
   clips=[{"src": apollo_clip()}], stamp="1969", label="Apollo 11 · NASA", highlight=True)
sc("s79-agc", "glass", "photo", "Komputer pemandu Apollo yang ikut mengantar mereka hanya punya dua ribu empat puluh delapan kata memori kerja.",
   "komputer pemandu apollo", image=img("agc_2"), label="Apollo Guidance Computer", tag="2.048 KATA MEMORI", tagAt="2048", highlight=True)
sc("s80-4kb", "glass", "memory", "Kalau diubah ke ukuran sekarang, itu kira-kira empat kilobyte saja. Sekarang bandingkan dengan HP kelas menengah yang punya RAM delapan gigabyte.",
   "kalau diubah ke", aAt="4", bAt="sekarang", highlight=True)
sc("s81-2jt", "glass", "times", "Memori kerjanya sekitar dua juta kali lebih besar dari komputer yang ikut membawa manusia ke Bulan. Dua juta kali.",
   "memori kerjanya sekitar", big="× 2.000.000", energy="T3", highlight=True)
sc("s82-tenaga", "glass", "foot", "Artinya, benda yang kamu pakai untuk scroll video sebelum tidur punya tenaga yang dulu bahkan tak terbayangkan oleh para insinyur luar angkasa.",
   "artinya benda yang", clips=[{"src": F(3180)}, {"src": F(143598), "in": 8, "at": "punya"}], highlight=True)

# ---------------- PENUTUP ----------------
sc("s83-rekap", "glass", "recap", "Dari telepon seberat tiga puluh enam kilo di bagasi mobil, ke batu bata seharga hampir empat ribu dolar, lalu ular di layar hijau, sampai komputer super di dalam sakumu.",
   "dari telepon seberat", steps=[{"k": "36 kg", "s": "1946", "at": "telepon"}, {"k": "$3.995", "s": "1984", "at": "batu"},
                                   {"k": "Snake", "s": "1998", "at": "ular"}, {"k": "Super", "s": "sekarang", "at": "komputer"}], highlight=True)
sc("s84-80", "glass", "years", "Semua itu terjadi dalam waktu kurang dari delapan puluh tahun. Dan perjalanannya belum selesai.", "semua itu terjadi", highlight=True)
sc("s85-giliran", "glass", "foot", "Sekarang giliranmu. HP pertamamu apa? Tulis di kolom komentar, dan kita lihat siapa yang paling jadul.", "sekarang giliranmu hp",
   clips=[{"src": F(130212)}], tag="HP PERTAMAMU APA?", tagAt="hp", highlight=True)
sc("s86-end", "glass", "end", "Pencet tombol ikuti buat tambah wawasan bareng Cetakinds.", "pencet tombol ikuti", highlight=True)

SOURCES = [
    ("Wikipedia: Telephone", "Telephone — Wikipedia", "https://en.wikipedia.org/wiki/Telephone", "Bell mendapat paten telepon 1876", ["s08-bell"]),
    ("Wikipedia: MTS", "Mobile Telephone Service — Wikipedia", "https://en.wikipedia.org/wiki/Mobile_Telephone_Service", "MTS diluncurkan di St. Louis 17 Juni 1946; peralatan ±36 kg di mobil", ["s12-stlouis", "s14-36kg", "s15-bagasi"]),
    ("Guinness World Records", "1973: First Mobile Phone Call — Guinness World Records (2015)", "https://www.guinnessworldrecords.com/news/2015/8/60/1973-first-mobile-phone-call-392969", "Martin Cooper menelepon Joel Engel dari ponsel 3 April 1973", ["s18-1973", "s19-cooper", "s20-saingan", "s21-quote", "s23-spek"]),
    ("Wikipedia: 1G", "1G — Wikipedia", "https://en.wikipedia.org/wiki/1G", "NTT meluncurkan jaringan seluler komersial pertama di Tokyo 1979", ["s24-tokyo"]),
    ("Wikipedia: DynaTAC", "DynaTAC — Wikipedia", "https://en.wikipedia.org/wiki/DynaTAC", "DynaTAC 8000X 1984, $3.995, cas 10 jam, bicara 30 menit", ["s01-harga", "s02-baterai", "s25-dynatac", "s26-harga", "s27-cas"]),
    ("Wikipedia: Telkomsel", "Telkomsel — Wikipedia bahasa Indonesia", "https://id.wikipedia.org/wiki/Telkomsel", "BTS GSM pertama di Batam, Telkomsel lahir 26 Mei 1995, kartu Halo, Jakarta 1996", ["s31-batam", "s32-telkomsel", "s33-halo", "s34-jakarta"]),
    ("Wikipedia: SMS", "SMS — Wikipedia", "https://en.wikipedia.org/wiki/SMS", "SMS pertama 3 Desember 1992 oleh Neil Papworth: Merry Christmas", ["s37-1992", "s38-papworth", "s39-sms"]),
    ("Wikipedia: IBM Simon", "IBM Simon — Wikipedia", "https://en.wikipedia.org/wiki/IBM_Simon", "IBM Simon 1994: layar sentuh, baterai ±1 jam, ±50.000 unit", ["s41-simon", "s42-simon2"]),
    ("Wikipedia: Snake", "Snake (video game genre) — Wikipedia", "https://en.wikipedia.org/wiki/Snake_(video_game_genre)", "Snake di Nokia 6110 tahun 1998", ["s45-snake"]),
    ("Wikipedia: Nokia 3310", "Nokia 3310 — Wikipedia", "https://en.wikipedia.org/wiki/Nokia_3310", "Nokia 3310 tahun 2000, Snake II, 126 juta unit bersama 3330", ["s46-3310", "s47-126jt"]),
    ("Wikipedia: Nokia 1100", "Nokia 1100 — Wikipedia", "https://en.wikipedia.org/wiki/Nokia_1100", "Nokia 1100 terjual lebih dari 250 juta unit", ["s50-1100"]),
    ("Wikipedia: Camera phone", "Camera phone — Wikipedia", "https://en.wikipedia.org/wiki/Camera_phone", "Kyocera VP-210 (1999) dan Sharp J-SH04 (J-Phone)", ["s53-vp210", "s54-jsh04"]),
    ("Wikipedia: Razr V3", "Motorola Razr V3 — Wikipedia", "https://en.wikipedia.org/wiki/Motorola_Razr_V3", "Razr V3 2004, ±130 juta unit", ["s58-razr", "s59-130jt"]),
    ("Wikipedia: iPhone (1st gen)", "iPhone (1st generation) — Wikipedia", "https://en.wikipedia.org/wiki/IPhone_(1st_generation)", "Diumumkan 9 Jan 2007, dijual 29 Juni 2007, $499 kontrak 2 tahun", ["s62-iphone", "s64-499"]),
    ("Wikipedia: HTC Dream", "HTC Dream — Wikipedia", "https://en.wikipedia.org/wiki/HTC_Dream", "HTC Dream/T-Mobile G1 Oktober 2008, ponsel Android pertama", ["s65-android"]),
    ("Wikipedia: Galaxy Fold", "Samsung Galaxy Fold — Wikipedia", "https://en.wikipedia.org/wiki/Samsung_Galaxy_Fold", "Galaxy Fold 2019", ["s69-fold"]),
    ("Databoks · data.ai", "10 Negara Paling Kecanduan HP, Indonesia Peringkat Pertama — Databoks Katadata (22 Jan 2024), data data.ai State of Mobile 2024",
     "https://databoks.katadata.co.id/en/technology-telecommunications/statistics/28717c17f789012/10-countries-addicted-to-cell-phones-indonesia-ranks-first",
     "Indonesia rata-rata 6,05 jam/hari di perangkat mobile (2023), tertinggi di dunia", ["s72-605", "s73-tertinggi"]),
    ("Wikipedia: Apollo Guidance Computer", "Apollo Guidance Computer — Wikipedia", "https://en.wikipedia.org/wiki/Apollo_Guidance_Computer", "AGC: 2048 kata memori kerja (RAM)", ["s79-agc", "s80-4kb", "s81-2jt"]),
]

manifest = {
    "projectTitle": "Evolusi HP: dari 36 Kg sampai di Sakumu",
    "mode": "full",
    "fps": 30,
    "audioPath": "audio/voiceover_evohp.mp3",
    "musicPath": "evohp/music_bed.wav",
    "musicVolume": 0.07,
    "watermark": {"text": "cetakinds", "pos": "bottom-right", "opacity": 0.5},
    "style": {
        "name": "Evolusi per Era", "look": "era", "confirmed": True,
        "palette": {"retro": ["#F3E7D3", "#E07A2E", "#2B2118"], "lcd": ["#9BBC0F", "#2B4C7E", "#0F380F"], "glass": ["#0B0F17", "#38BDF8", "#F8FAFC"]},
        "fonts": "Inter 800 (judul/takarir), JetBrains Mono 700 (tahun/spesifikasi)",
        "graphics": "70% footage asli (stok Pixabay + foto/arsip Wikimedia Commons & NASA) / 30% animasi; palet berganti per era",
        "motion": "potongan 3–6 dtk, cap tahun pop-in, kartu spesifikasi, takarir karaoke bawah tengah",
    },
    "disclaimer": None,
    "voProcessing": None,
    "sources": [{"short": s, "year": "", "full": f, "url": u, "claim": c, "scenes": scn} for s, f, u, c, scn in SOURCES],
    "scenes": S,
}
out = os.path.join(HERE, "..", "manifest.evohp.json")
json.dump(manifest, open(out, "w"), ensure_ascii=False, indent=1)
print(f"OK {len(S)} adegan -> manifest.evohp.json")
