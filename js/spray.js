// The airbrushing on his painted hoodie, sprayed into one picture: the back, the front, both sleeves and the hood. No drawing library, as it is
// done in a background thread. All of it is in the numbers of the owner's photo, which shows the back.

import { FRONT, PANELS, SIZE } from './panels.js';

const { min, max, abs, floor, sqrt, exp, sin, cos, hypot, PI } = Math;
const clamp = (v, a = 0, b = 1) => max(a, min(b, v)), mix = (a, b, t) => a + (b - a) * t, step = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const rnd = (a, b = 0) => { const v = sin(a * 127.1 + b * 311.7) * 43758.5453; return v - floor(v); };
const TABLE = Float32Array.from({ length: 65536 }, (_, i) => rnd(i & 255, i >> 8)), mist = (x, y) => { const i = floor(x), j = floor(y), s = (t) => t * t * (3 - 2 * t), f = s(x - i), g = s(y - j), at = (a, b) => TABLE[((b & 255) << 8) | (a & 255)]; return mix(mix(at(i, j), at(i + 1, j), f), mix(at(i, j + 1), at(i + 1, j + 1), f), g); };
const rgb = (h) => [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));

// What the paint is like all over, measured on the photo in squares of ten: which of these colours, then how thick, from 0 to z.
const TONES = '4ea2f0 9de1be 97c8e0 e3c175 77a5e9 d5b7d3 9eddd9 aeabe0 dcc3a9 a3b9df d9a0da beb6da e488b0 9babe3 8aaae7 9e9ae6 d2d0c9 e86aaf c6a3de c4ccd7 acc7db ea8384 a1e691 62b1eb e095c1 dba7c6 457eec b3d9ce 79d8e2 e080d9 8db9e4 b5deab b895e4 77bbe7'.split(' ').map(rgb);
const FROM = [12, 30], CELLS = `
  ..............................................................................................03q2x4q2..n4..q2..n4n4s503
  ................................................................q2..............................q2n403n3......03x4n4n4x804n5
  ............................................................................s4n3......................q2q203q3q204q2n4ufs7x7s5s503
  ..........................................................................q3x4q2....q2q2q2q2q2q2q2..03q2........x5uan5uks8s8s82c2c2b29kq
  ......................................................q2..............q2n4x4s5n3q2....q2q2q2q2q2q2q2..q2s3n2....s82g2e2fs7s82iuouk6b6b6g2c03
  ..................................................q20303q2........q2n3q2q3n4x403q2q2q244n403x5x5s5n4x4s765n267s4672j6l6b6b6e6n6l6jsh6c6g2is5n3
  ................................................................n3n4q2..q203n403q2n324282fu9x8x7x5s4x6s7681a642f6b6j6m6n1i1j1o1mur2r1g1c2cs5s5s4s4
  ..............................................02q2q2..........03x7x6q2q3n4q2n4s7s6....9jugei9kuen6x8s5s4676e646f6i6m6l6o1k1m1mro6l1j1i6826kis52an4x4
  ....................................r4j5j5j5j5jbj942q2q243q2n3s7n60303x4u7..q32h2c..q2ug7lfpxqudxbxes8s4sa67686erp1h1j1m1qrmku9s2q6fkqkes56828u6u6s5n3n3
  ....................................r7j7j9kcbd5gpq5b9897uaueumujx8ubu8q3q3q2..n8xdq2q3dabrounnumuikvugucuc2j6c686c6e6lrmjtjnku9w2o2k6e68692e2ixbx8x6n3x4
  ....................................kbjejhjkjm8j8u5u5m9h9h9eueujucuhucubn404q3xiut2bu77eaoow9sxhuj2t2kud682gu9u84duiko5rpsrrrr2s2uuqrovovt6kkyumx7s603s6u8
  ....................................kogk8m3m3q3s8mpn8ugpjmji9i2h9j2lul9pufn6q2nmnpur9s7q5qis5vktulxn2m2i6n6ixgnj0nxq5nptpu5tgt9nfmdsktgr8q6d2julx8s503s5xb
  ....................................8r3u3r3o3i8djf5l8t3t3v8vgmjmkhki9iuiub05x8ninmdobrbtxu4r5u5v2nxq9t2k6l1lxpnunrfmor8rjqbsjxpswi9rrxvyvv692asas7s5s5x6xa
  ..................................3tlt3t3oggga5f5l8t3t3v3v3t3s8r8ogpji9lei4fepesepirjv4u0q0p7qpvjz2xjw9f6hvo6k2s7ktpot5n7n9qinhvbl2r6vvvvv6d6fs82as6s6x5x9
  ..................................lrco8h3o8mjepfospp8o8u3t3t8p8q8rpt5sbvdn4i4memampwjynq0qnneppubxnu2tdgrhvqsh2m7nas5pil9juleialpsbnjogm8qsdsds8s8s7s6n5x8x9
  ..................................3p5mkoge3t8h8scscmprpsclcjpt8ugsjv5u5tdt4n4n4moqpv5u5v7q0l4opudv0uxuumkp1r6kuk7oas7r7ldkxe0lnioqil5p5mpqnhnj2f6c6767x6x8x6
  ..................................cn5kkjgj3s3t3tcscqcmtfa8acal5v9w9tbu5tbueu4p4kwkwlimflamamar5vnvxunvuuro1psl9mboaneodowjdgnm4n5qjujyko5r4p9lgq1f6g67s6x7n6
  ..................................ok5fjk8m3t3w3t3tcrcoaaibwcii5v9pdjdr5tbt7v4v0l4n4l4n4lerpv5tbv0r2vxv2tgp1rgqprbsdtel4swk7n7sbsjtrxrqrtrt9p9v8tvr6hs7s7s6x5
  ..................................oi5jgm3r3t3u3p3s3tltcqtiweigbt9ndkdp5s7vdueu4udtdm4idpfr5vandnuwkwkv2sps8o8noqaodqfjwgtlau5w5wpvgrgqjfrqgp5rptgwscs8s7s603
  ..................................pmcs8t3v3v3v3p3t3u3slscsam7hbsdhdjdn5t9qerxwevdsbrim7sbx5uaqeouukxkxjvgq8t8n8pooflejwhtpasjqjqamospsosovps5sbs5wxnxes9s703
  ..................................oolu3t3v3v3tlqlult3t8voririmbt7mdjdm5tunxmxxxuus5rpubw5woupt7s2xuwkw5ugmjpjm5oirenehwmtspsbl9g7hdqxykyptprah7lptgq6o2n2is6
  ..................................ctlv3r3t3u3pcuctcocwpwprilalas7kdedl5uuqusxwnt4kaqptpwpvpu5u9p2rxukwjwprjjdoemxvnn4i9totpsbe7f7i7msy2zuyds7gdigo8svygtjms9
  ....................2c..........p8owlt3q3v3t3scvcookplantltjtpaq7e9d7lbuunxrxxnp7qpt5woupu5tbskp2qxvuzbxbndouoeouuus4i2s5vpn7cdcdgbr9wuputuvnjxl1qgsrugogsvj
  ....................2f27........g4plln8s8u3t3tcwcmaeolcrtnakan7nd99a7j5sndnkxvnobtps5uor5w5tjvkxkxutdwwo4rdonu4reu2reg4pbw5pbi9edijw5wdljojpxing6lrsnrsggk
  ................57k62dkl........565fckgqjh8qcucuclcpontgwgbdjf7ed99bbjbrnenjnx0nbsarptpt5w5ujykx9tboiqalwoir4v4wftdp4f4m7v5t7j7d7dkm1xrmjhvnjf9njegu2mrngr
  ................bcku2i2i2g03....h3l6ou5l58pocvcqonhrtmtefej7ge7f7d7e7nbs4exq4werbv5qaqis7u9vkxkxdtioon5oko7qds4vbx7u9o4l7v9wimidigigrlgtgj8jgfbk5j8t8s5t9m
  ..............84kg9o2a2c9u2f......cmox5j55oscvolokonhramii5f5hbi7k7lbkjiknuvuu9wbtbrdreufrevuxkykuippp5prrumdoeubxbwbv7riubzbu5k5kahoi8s8tpqpl5lpu8wptruxg
  ..............gdbmkp2k2m2q2d....a6cqcvpgabcuctcqcpcmcsahagagin5r5t5wgtgrju9vuwduet4s4r4tioap7w9w7saqoq5qjtks5n7v9xbwbwiuatjykqjpptovpu8s8scqotpypxpx5rrv9h
  ............8agjjmknksku2j......iccpctaaohctcqchoioecqaiakakappupw5x5v5u5ubu2tkskskuer7s5ubsitwranpqoq5qgnrt5qjy9w9w7x9xiwbw7jkhgkpo5spsptpspvpw5zpx5pgp5k
  ............8f8l8rgnkikpr7......t4hlcrt8hpctcqcdoeoccooqosovpwpwouovpv5u5wbrksjqjvjxbtpsbw7qiswqaoosps8lvrrrgujy9vux7w9xbwbwbj9egdgqrr7mii5r5vpv5zpx5t5i5l
  ............vjvnvrgtvnrqg8......5acncqafcrotctlrllcbospv8vlvovctosal5tbs9pbogogrgvkybuotbq7nasaooootprgnvurtgu5udouq9yeu7u5v5tdi5rjubqbpitaqpupwpxpypt5jjj
  ..........vgvjvpvvryvursr8......a7hlotbrosososltlslm3t8y3vltcucsomigaq7kdfbm5tgsjx9ydvasijifpocrolouptgrgtrtgujrugekxweueq5y5x7ratauaxoxivoqap5v5yoxpxboks
  ..........v8vbvlvtvvvvrmr7......a8cnotbmcghnhqlslululv3xltltlqcradicao7kdekojvjvbzux4vit7oicpmltckcrpv5uprjprxrp6c9guuut4n9wbxbxawpvavbubwcsaopu5youoxpsii
  ..........87v9vjmqmuvvrrrgj4....a5tkcsaatbhkhkllltltlultlqlrlpcrpe5cpr7jdh7kjsbtky4xevaqiiwdailohlcmovorosjfrzrs6g6fkp2rum9tjy5zpxawpv7qelakanpt5uaioupx5s
  ..........vfvf1cvsvwvw1irprh....t4tccrt8a7tkhklpltlultlrlqlrlqlucq5gpqbhdfii5qbp9y4wdqcrwc7daglohncmhscqprjdvsru6o1ivs6rugurjy5ypxawwpeneowjanirbsijahpp5q
  ........mjvnvkrivtmumw1f6g6m....q2t9crocidakhmctctctlslrlslqlslvltoronbe7fbl5pbl7v4vfohpwbdc9qafhmckhthrop5egprp6o6lrxjvuiuqbypx5xit4p4heqwmao5s7s7nii7lkk
  ........vmvpvrvpmrmumv1mrm6l....a4taoqoda7ahhnctowcultltlslscsovcwcvoq5bddbj5n7jbt4ufohna9e9uj7lhntihthsco5kgurq2hunkzbwumuo7wbw7uaoeoedfefpiqoqdp7rwkfiur
  ........1i1ivlvvvvvvvwrsrmrkr7..f2t8ontdt6tehrcuovcvlslslrlrououowoxowagfa5g5s7mbt4rfohpa8e5u69lcotlcshscpjsjv6duhxunxuyno2m9wbs7piodiniedfptqao7qdjwiwjdh
  ........rprkrivsvxvvvxrq6brnjk....t7tjteietehqcuctcrorcpcocscrovcxhvcuopwa5h5qbm5t7ralhrbl9be6fatlthcscucrppjwkqun4snznx0oxkrukrorwp7c4h4hdsotorij797bfddd
  ......rfgmgprm1fvtvxvx1o1irjrm....t8ththw9tghqhrctopimbpokcrcrowcqltoupvafahajbp5s5nolhsabd8e6e8tghhcoovcp5ogq6m9vxnnxuznl4jjvrsotiofd4g4sdpasapomw9e7ub
  ......jl8o8rgmrgvyvwvxvrvovgrh....t7tgtit4tdhqcsctaragikapcqopoxcrlucsouosonaj7q5u5polhst6f446ufifcjhnpwcnjrrs6f2o2kxuxznjnigqjtotopfh0j4pfiiuosol7be8ub..x9x8n7n8n8n8n8n8n8n9x8x9
  ......go8o8t8tgfvvvwvwvsvrvfrh....h3hitjt4tbhoancsorihtbtmhqorcwculucthroucuomik5v5ponhrt9f4x5ud7bcehgouoojsjskm2i6i6sxyxfxggmpv5rpwil4l4n4qwuorac7ie8k8..x9x7n7xan8n74bnan8n84b4a
  ....rjgiragrvsvnvsvwvxvsvs8lgm....t5hihgt5ihtliocrhriltfhphscsculultcthrct5xosai5vbpapol7k9c0304f7ofthcvpu5qjsbnucrl6p2v2fufbmpx5v5wptfj4q7wfstoae7ieaj5..xax9n6xexen94f4e4d4c4g4949
  ....6g6g1kmtmtmtvvrrruvqvo8j8p....q2t8t7t3ieiiwmtrhrtntkhrhscvltltlthrhrctpvovprptilaodi9o9tx8xd9pplagov5x5pjz9s2mjmro6v2gnb7o5ypx5w5yio4qdtesamifdjecj3..s9s868xaup4h4j4f4eelenffef
  ....6c1lmtmtmtmsvurprkvkvjvkvq....q2..f3..h3abwmtrhrhotohsltltltlulthrhsctctaxpwpvalbpeiuk9vubudue5iteovpx5rbpku9ujmjtrrkk4dwj5xpxpx5yap4m4mepwkacdgubg2..6a1b6hkm7wdver4j4hdviwatiq
  ..1a1m1rvt1p6lrnvsrtrrvovnmnvt........q2q2..t4tdhnhqhohrhtlvlultlqluhthtoshsovaqpt5sbsurupuf48e947afchcucvotil9u9tjojsknkknafhpxpxpy5xiq4j4kemfka9dc2a33..6e6irr5tasit7tenflasoxowowip
  ..1n1s1p1g1c176f6hrkrpvhmlmnvs..........q2..t3whhjhotihrhthvhwhthhhohthrtlhrtqwi7ibw9p4bn74647e8e9achihspy5xbu9r9tbmjnukxe4ffh5xpxowap7qefnhfgij7huc6d....6h6pgoovavpuauisiqoxowow5ypw
  mrvq1g6i1a181a696arnromlmkvivn........q2q2..w3idtfhntghlhshuhwhwhnhihshqhlhqtlfgeedpdk47q3n546eaufbapncppvavatdnuqbpjkufxa4gdj5xowoximdm4b0g4daf7edauc....6g6pgpoxpyowpypxpwpxipwnivoxax
  1gm9196hm4m4m4s4rerqvmmlm9vgvn........q2q2....t5tchmtfthhphrhuhwhwhvhuhqhohotkfdecdfedean6x6x7uj9o9c5pas5y5wpvdjejbpgjubebdk7k5wowowwmdqef0e4bad7gebe9....6i6qgncwoxpxaqpxpx5sdsfo7tou5y
  m4m2m217m3m31415rj1lmovmvbrgvk..........q2q2..t4tahmtgtgthhqhrcvowcwhwhthphotkwae8eaece9x704x7ufxbebjrbwpvou5x9kdqboglebdhiniqawpxoxilef9nnb0aacwcebk8....6b6mgopv5w5v7r5v5ybxetdsduosox
  ......m2q2s31518rn1kvorcm4gegi..........q2q2q2t4t8hmtithtehmhqhtowowcvcwhshrooia44e6e9dau8x6x8x949eejtbuctou5wkwdoijgnebfi5ppvawavowikdguan80dwbe74ak7..6b6b6ort5q5sbsdubv5y5v9s7obspwpx7p
  ........s4s5681e1n1prhm2..gdgj........q2..f4q2w3t7hmtmtitdtahnhscrcuovcuhtcuoqad444446e8e7x7x8x7x8dabq7tctpw5t9s9vbjgod9fipt5sbyivowikedxe0b0jncxcebk9..696c6m6rjqbs9tesbv5y5y5y5y5x5z5uem
  ......176c6c191jvqrnm3....m3vh..........q2q2f3f2t6tlhotjtet7hohstlanpxoshthsonadf4..q2x5u7n4e7x6x7u9kibuasow5wbq7pbkgp99wepsdsbxastuwleb4g0h0g08xeu9ka..696c6k6rrwkwkyky5x5z5xbykybwjzjt2i
  ......17m6m61dvrvq19......m2vg1h........q2q2f3f3t5tihqtktdt8hpcttliioutmothtonaed4q2..03n4u5x6x6ueui9hkubxpwpvipdmbmgpkaweapuvauawttwl4dncn64b46uhua9d..691d6krrjpktkyby5ygzjz9y2wdqjxjvkt
  ....656k1e1gvlvlrqm2......m5mg1g..........03q2f3t5tehptltctdcqowomihouin5rcuonadq3....q3q203x4n5ecujujjrbt5x5yiv7qjkvrkaigipevitauatwi4ae6n5uodg9m9f....6a6g6nrqgs5ujx5w5xgzjz9yby5vjvjtkq
  ......6jrpvqvirn1e........16mgmd..........q243w4a4tchptntdtehscvonigovahancscpaf95n3q2444303u4x5x8ebudjrikow5was7ojhvrkbikioeriuiriufida4445dowjwgdb....6c6h6qgr8u5v5xpx5ygz5xbybt5wgyjt
  ......rr1tmh1cm415........18mjmb..........q2q2b4a5tbhptnthtehuhsop7ipwagakclcsahf3q2q2q3u4u425x5u7e7ubjoajpxatav7lrgvr2aijilfn7vwqitfid843q3fcwhweub....6c6irpgrgupupwpxpxgzgyjokmgr5yjt
  6665666q6n6nrcs4..........m9mhmb..............q2a5tbhptooptdhvhotq7jowti5jofcvoki644q2q3n303x4x5u7u6uagnbq5xpujwkg6hvqkcikikfhduwriqwj96q203d6fcfcub....6c6l1pgvgvpv5ypy5ygzgyjqrqjs5yjr
  ....6f2mkp6m69............mcmdmb............0343a8tdhotncstahutktpinowth5ha8cucnicq2........q245e6e7dagl7rispvgvkp6nvqkdilijwhitwsipwj774343u4e748u9....6a6irqrrgugvgpgxgzgzgxjnroju5x
  ....2d2j69kp6i64........s81im9m5..............e3a8thhotlcvtchttjtoiqouac5bi9crcrafq3........03e6e7e7u9jjbobv5vjnjp6jvpkeikwkwiasfriqwii703q2u4u7x9ua....696hrvruvtvuvpvwgzgygvjsjvjyky
  ..29xb2d2f2i6cr4........s51dm8..............q2e3w7tfhntkcvtitptitninat7db7w7oncuade5......q20344e7e89jjlbminatbu5lkh5lwftlwiwiot7uapwhi7q243u6u8u9ub....696d1k6orwvwvygzvzvyrygvjvky
  ..s62k2b2g67............s61fm6................q2f6tehmtkhvtltlwgtmalaq9h75f6ahcwaee5q2......q244x5uauljjbh7r5xbpihikppwgtkwhwjotwsapidb6q2u426u6e9......68681d1jrtrxvxrzvyvxvyvwktkw
  ....u7s4..................vcm7........q2......q3w6tdhnhkhttltkwconokom9fd8w4acovaee6q2q2....q2x4u6e8e9ucuf7tpvilwjalorwhtkwiwlouwrisicf4032426u8e9......2968memh1q1xmuvyvyvyvvvu6o2u
  ......................03..re..........q2........d5wchphmhrtlagicanomokdadfd7iaopaff8e5......0344u6x7e7ubec9s5w7n7kilcutitjwm9vbvirbx7cq2q32526u6u6......286a1j1jrsrwvyvzvzvy1o1psg
  ........69..........q30e..r5....................q3i8tjtgtfcjacibamoooi76eheif9akakwef9q2....q2x42625x5x8dc7l5y9w9w7touaiao7udx4wftdt9i43k426262427......s7696p6l1k1qmvmxmxvx1l1l6j
  ............................j5............q2......75i9a8t3a7a7ibpooraeb4ddemf9igopwi7ce4....q2u5262626u7ucde5vbo9r9x5yiiipdteu4vfudv9n032626252597......s7s66g6j1g1kmsmxvzvx1o1k2s
  ............................69....................q2i5i8f3....abopota9f3eaenf8wdoowhwbq2....q3n32427u647ufdgpsimdn9vjzig7ndnfritfterdg4326e5u52798......s7s71e1j1k1mmtvxvy1w1q1l
  ..........................2e2j..................03q243i4q2....a9oqot5874eaeof9weakii7aq2....q225252726d99odgapiqds9v5xtffido7sioeu4qdmu7u6e62626........s867memk1m1lvvmvmyry1p1l
  ........................kd6766......................q2..q2....a4orctia25uhdkd8wciiwdd6q2..q2n3262625u5u8dhdjbt7sdr7potta7n7o7u7r4v4oddu7x6x52527........sdsc6amg1l6mvsmumxrw1o1h
  ......................r46b..2e2f........q2..........q2q2q2......oqcricuauqecd7f8d9f7q2q2q20324k5j7k5u545fefqiu7vdnwkosa9wh7qbvdr7sdrfbe6n5x5x4u5..........6m6h1d1f1lmsmrmwrv1m6i
  ......................6667u82n28................q2..q203q2......cncr7dulund7u6d695q3........q2u4j694e4f7wkfrbw9y7nalosifwh7tbv7uindkean5n5q3q346..........6d1d1h1hmjmr1pmt1s1k6e
  ....................n2kb..2e2f............03....q2q20303q2......ckcpdlusuke7u6x4x4q3........q2n3q2d5d578wjwm5vbswjppouajwgioitipalfd460404q2n4............s81i1h1k1omnmpmo1o1c
  ......................x3..r7kdr6..........03......q2n303u443....ckordsurecx54444n3n3..........q20396k7bbwfwjas5kafotovajwgimiqaoakf9q303q2n3n5............m81c1k1m1rmlmlmk1n1f
  ............................n3r4..........03n3......03n3u4x443..ci5oknx6x4u5x4242543............03k5k5b7ibahptgo5iovovaiwcakalaowe03n4q2..q304............19m71j1pvp1nml1p1k1f
  ..................65......j6n2..............q203....032503q2q2f3ofbg94..............................q2f3i8ahpt5e5douosaef7wbwd7aq3n4q3..q2q2n4............s416mj1qvomk1m6o1h1c
  ..................2602....j8..................q2..................uc....................................77igpu5j5fotajw7f5q3q2q3............x4................mgvr1l1j1m1o1h
  ..................24......g4kckf..................................n4umul................................q258pt59ahpswbq3q2q2q2q2q2........................................1g
  ....................................................................x8x7..................................g45lbaihpr78q2....q2
  ..........................g5..............................................................................q2b67bigpq76
  ............................................................................................................q2b65fpq97
  ..............................................................................................................ga5bpq95`.trim().split('\n').map((r) => r.trim());
const cells = (() => { const w = max(...CELLS.map((r) => r.length)) / 2 + 2, h = CELLS.length + 2, d = new Float32Array(w * h * 4); CELLS.forEach((r, j) => { for (let i = 0; i < r.length / 2; i++) { const a = parseInt(r[i * 2 + 1], 36), c = r[i * 2] === '.' ? null : TONES[parseInt(r[i * 2], 36)]; if (c) d.set([c[0] * a, c[1] * a, c[2] * a, a], ((j + 1) * w + i + 1) * 4); } }); return { w, h, d }; })();
/** The spray at a place in the photo, smooth from square to square: colour, and how thick. */
function haze(x, y, out) {
  const { w, h, d } = cells, a = x / 10 - FROM[0] + 0.5, b = y / 10 - FROM[1] + 0.5; out[3] = 0; if (a < 1 || b < 1 || a >= w - 2.001 || b >= h - 2.001) return;
  const i = a | 0, j = b | 0, f = a - i, g = b - j, B = (t) => [(1 - t) ** 3 / 6, (3 * t ** 3 - 6 * t * t + 4) / 6, (-3 * t ** 3 + 3 * t * t + 3 * t + 1) / 6, t ** 3 / 6], u = B(f), v = B(g); let r0 = 0, r1 = 0, r2 = 0, s = 0;
  for (let q = 0; q < 4; q++) for (let p = 0; p < 4; p++) { const k = u[p] * v[q], o = ((j + q - 1) * w + i + p - 1) * 4; r0 += d[o] * k; r1 += d[o + 1] * k; r2 += d[o + 2] * k; s += d[o + 3] * k; }
  if (s < 0.05) return; out[0] = r0 / s; out[1] = r1 / s; out[2] = r2 / s; out[3] = s / 35;
}

const INK = { pink: 'f07ba6', hot: 'ea5f97', rose: 'f29ab8', pale: 'fbd3df', mauve: 'cf6cb4', plum: '9a4fa0', red: 'e8455c', coral: 'f28e8c', peach: 'f8c9a4', cream: 'fbeedd', yellow: 'f3dc52', orange: 'f2a45e', lime: 'b9e05a', green: '86c25a', mint: 'c4f0c0', sky: '79bdf0', blue: '3f8fd8', deep: '2a62b4', ice: 'cfe6fb', white: 'f6fbff', lilac: 'b9aef0' };
for (const k in INK) INK[k] = rgb(INK[k]);

// What was sprayed over that, by hand and one after another. Each line is a tool, its numbers, and where it goes:
//   hole soft                    where the cloth was left bare between the paint
//   band wide wide2 ink ink2 a   a stroke with a clean edge, from one width and colour to the other
//   fill soft ink ink2 a         a patch, from the top down
//   drip wide wide2 ink ink2     paint that has run, ending in a drop
//   line wide ink a              a thin airbrushed line, with its own glow
//   star size / dots size / bead wide ink   the sparkles, the soft spots, and paint that has run into beads
const PARTS = {
  LEFT: `
hole 2 : 303,452 312,445 322,450 328,465 322,478 312,486 304,490 302,470
hole 2 : 318,429 345,418 370,412 377,423 360,440 345,450 338,458 335,440
hole 2 : 372,456 380,445 387,446 377,459
hole 3 : 398,466 415,455 427,470 430,498 423,515 411,520 404,506 398,490 388,478
hole 3 : 438,472 447,460 458,462 466,480 467,520 466,560 455,564 440,560 436,530 435,495
hole 2 : 485,490 492,487 499,505 500,540 498,560 485,564 478,550 480,520
hole 2 : 513,530 522,515 533,510 525,522 522,540 514,556 508,550
hole 2 : 374,548 388,540 404,535 430,540 434,565 430,572 405,562 388,555
hole 2 : 318,543 332,541 333,560 325,590 314,606 311,590 317,565
hole 2 : 348,588 362,583 376,582 382,600 381,617 370,606 355,598
hole 2 : 365,522 376,516 390,524 378,530 366,540
hole 3 : 392,577 410,570 430,576 412,586 392,590
hole 2 : 443,625 452,610 461,602 462,625 455,650 446,642
hole 2 : 470,608 482,600 497,606 498,640 497,690 494,706 482,690 470,660 465,630
hole 3 : 314,628 329,625 335,650 337,705 320,705 315,670
hole 2 : 345,642 353,628 356,640 348,665
band 12 13 peach yellow .95 : 294,446 304,428 325,421 345,414 358,404 361,394
band 15 9 peach yellow .9 : 303,430 320,432 330,446 337,462 342,474
fill 1.5 rose peach .95 : 355,386 361,387 371,402 388,413 408,419 422,421 421,429 398,433 376,430 366,420 358,409
band 15 13 peach rose .9 : 388,430 418,432 446,433 468,437 482,449 494,466 506,484
band 17 12 pink rose .85 : 366,428 356,448 352,462 372,470 392,480 410,496
band 11 13 rose mauve .9 : 432,452 436,480 434,506 420,522 396,532 374,546 384,562 390,586
band 13 9 yellow yellow .8 : 346,466 368,478 390,492 404,508 384,510 362,518
band 13 15 yellow peach .8 : 336,474 326,496 326,520 334,536
band 12 14 coral pink .95 : 299,446 299,490 305,540 304,590 300,640
band 13 15 rose pink .9 : 352,516 348,548 338,580 328,614 344,640
band 10 9 rose pink .9 : 471,452 474,490 472,530 468,560
band 22 26 pink pale .85 : 396,602 428,590 458,578 490,574 520,562
band 26 30 pale sky .7 : 505,572 535,556 560,540
band 13 17 sky ice .8 : 506,486 508,520 504,556 500,580
fill 7 orange pink .55 : 372,612 402,606 420,626 424,656 408,684 378,680 356,664 358,634
fill 2 pink mauve .62 : 345,692 400,682 440,646 452,646 480,684 512,724 545,764 520,758 502,752 504,800 498,822 480,806 455,800 425,812 402,776 382,746 360,722
hole 2 : 440,756 450,763 461,777 448,778 438,769
fill 10 orange coral .6 : 412,738 440,722 462,742 456,768 430,762
drip 11 11 pink mauve : 302,630 306,680 311,728
drip 7 7 mauve pink : 293,650 296,690 302,729
drip 10 11 mauve mauve : 341,640 342,690 346,722
drip 12 10 mauve pink : 368,745 376,800 384,870 388,942
drip 5 9 mauve pink : 397,800 400,850 406,940
drip 11 8 mauve rose : 425,800 427,850 424,902
drip 10 5 mauve pink : 438,820 444,900 447,1000 448,1045
drip 12 7 mauve rose : 466,826 463,890 456,960 454,1044
drip 18 5 mauve pink : 488,806 500,860 516,930 524,984
drip 4 3 mauve mauve : 420,900 416,925 415,948
drip 9 8 pale rose : 500,598 499,660 497,715
drip 9 8 cream pale : 517,640 520,690 523,742
drip 13 12 sky sky : 538,618 537,655 536,682
drip 9 8 rose pale : 536,684 539,720 543,762
drip 10 9 rose red : 552,626 553,680 554,724
line 2 white .75 : 436,484 442,466 455,460 463,478 463,562
line 2 white .55 : 450,470 448,520 447,562
line 2.4 white .7 : 480,566 482,505 491,486 500,500 501,560
line 3 ice .7 : 306,480 316,470 318,456 309,452 303,462
line 1.8 white .7 : 366,692 385,702 393,728 408,737 420,712 414,688 402,686 398,704
line 1.6 white .6 : 432,688 424,722 436,742 443,712
line 1.6 white .5 : 452,684 456,714 450,738
line 1.4 white .6 : 326,636 334,664 329,692 332,722 346,762
line 2 white .5 : 465,668 480,700 484,732 500,742 512,760
line 5 ice .28 : 290,432 318,412 352,402
line 8 ice .22 : 410,404 440,396 470,414 500,408
line 2 white .5 : 416,578 440,560 466,566 494,558
line 7 sky .5 : 449,845 462,890 488,930 499,962 488,1000 466,1022 454,1046 462,1066 480,1068
line 6 ice .6 : 548,768 572,756 584,744 574,732 560,738
star 9 : 318,618 437,843
star 7 : 540,768 454,802
dots 9 : 405,700 389,698 465,690 492,728 505,745 415,708
dots 5 : 326,655 330,690 335,730 350,768 492,660 508,430 480,416 440,404 330,412 310,416
`,
  MID: `
hole 2 : 591,482 597,484 596,500 590,494
hole 3 : 562,596 574,582 582,600 583,640 578,724 566,724 560,650
hole 2 : 604,628 612,640 618,700 624,740 614,700
fill 1.5 deep blue .95 : 546,440 560,424 577,415 585,436 589,456 580,467 566,454
band 13 15 rose pink .95 : 572,468 552,462 532,464 524,452 532,436 548,424 566,414
band 13 15 pink rose .95 : 566,416 578,412 590,428 599,448 594,470 584,484
fill 1.5 coral pink .95 : 574,384 581,398 589,418 576,417 564,419 567,400
band 22 16 rose pale .9 : 586,476 578,498 560,510 541,500 524,486
band 24 30 pink rose .7 : 560,520 552,540 566,552 590,540
fill 10 pale rose .6 : 545,515 575,505 600,520 625,545 640,580 610,585 575,560 548,548
line 2.6 deep .8 : 613,410 612,440 605,474 602,500
line 2.6 blue .9 : 612,424 618,456 626,484 624,500
line 3 sky .9 : 608,440 611,470 616,496
line 2 blue .8 : 582,384 592,404 598,420
line 5 blue .6 : 558,498 566,480 556,466 542,472 544,486
fill 6 white white .75 : 606,488 622,472 638,480 634,500 618,506
band 11 14 red red .85 : 590,585 592,616 594,650
drip 9 9 red coral : 602,640 612,690 618,740 623,790
drip 8 8 pale cream : 623,786 630,840 636,890 640,912
band 16 22 pink red .8 : 628,580 636,616 630,660 637,706 640,745 662,772
band 24 18 hot hot .8 : 652,790 645,812 662,836 660,862 654,884
drip 11 9 rose pink : 660,880 664,940 667,1000 666,1036
drip 12 10 cream peach : 665,1040 666,1060 665,1072
drip 8 8 lime mint : 666,652 667,690 668,725
drip 5 7 cream cream : 669,800 674,850 682,906
drip 6 6 cream cream : 668,820 671,860 673,884
drip 9 11 peach green : 697,690 698,760 700,830 703,900
drip 12 10 coral pink : 700,900 702,960 706,1010 707,1050
drip 15 9 rose rose : 700,1010 694,1060 692,1112
drip 12 6 sky sky : 709,655 713,700 717,742
drip 8 6 cream cream : 677,1026 677,1052
line 3.4 white .8 : 648,766 668,788 652,815 646,842 670,862 660,896 648,928
line 6 ice .7 : 648,928 676,946 704,952 700,976 672,992 664,1012
line 2.4 white .75 : 676,640 688,658 672,678 690,698 682,722 668,708
line 3 ice .6 : 636,614 646,650 638,700 652,734 648,764
line 1.3 white .75 : 600,620 598,680 604,758 600,786 616,802 612,836 628,852 622,910 632,946 644,980
line 2 white .45 : 520,385 518,410 512,440 504,478
line 2 white .45 : 516,430 524,462 530,484
line 3 ice .5 : 512,398 526,394 532,410 520,418
line 1.5 white .7 : 556,360 562,384 557,404
star 9 : 519,384 567,364 660,730
star 15 : 616,397
star 8 : 600,786 597,740 622,912 645,975 612,840 598,708
dots 9 : 588,655 592,690 582,590 624,404 560,374 650,1004 676,1000
dots 6 : 552,430 560,432 566,424 572,434 564,444 574,446 582,452 520,412 516,440 611,362 638,360 600,374 700,745 685,760 690,780 684,810 688,840 686,870 690,890
`,
  RIGHT: `
hole 3 : 660,445 672,432 690,430 695,440 688,460 672,470 660,474
hole 3 : 708,440 722,425 740,425 752,440 761,458 752,473 735,468 718,462 704,452
hole 2 : 737,520 745,503 762,496 772,500 776,530 782,550 790,565 770,568 750,562 738,540
hole 2 : 822,510 835,488 843,505 846,530 845,555 835,569 825,560 820,535
hole 2 : 861,532 872,525 883,530 877,545 861,550
hole 3 : 742,577 750,572 760,590 762,618 752,612 744,595
hole 3 : 790,640 805,628 818,635 821,670 812,720 792,732 777,700 777,665
hole 3 : 663,506 680,505 683,530 665,530 654,520
hole 3 : 680,602 692,606 698,628 690,656 678,645 674,620
hole 4 : 697,484 712,502 715,535 718,562 701,546 694,515
hole 2 : 770,451 778,448 781,458 772,464
hole 2 : 795,450 801,455 800,470 792,462
hole 1.5 : 785,472 791,469 796,478 788,480
hole 1.5 : 789,482 803,481 801,491 792,489
hole 3 : 790,596 806,590 808,602 790,606
band 6 8 mint lime .85 : 646,484 654,444 670,420 698,412 714,390 744,376 766,366
band 12 9 lime peach .75 : 650,486 660,500 676,494 688,478
fill 1.5 yellow lime .9 : 788,412 812,399 810,424 808,452 798,448 792,430
band 12 13 pink hot .9 : 694,458 689,440 704,420 716,406 728,398
band 10 12 rose hot .9 : 738,408 754,424 764,446 771,468
line 5 hot .85 : 722,402 730,414 750,416 776,411 808,419
band 17 14 mauve hot .85 : 722,536 721,508 738,492 764,486 792,494 814,506
band 13 11 peach lime .9 : 828,466 842,478 849,502 872,511 890,522 900,534
band 10 13 lime peach .9 : 900,535 886,550 866,562 852,582
band 10 12 cream lime .8 : 778,532 789,556 800,582
band 11 13 lime rose .8 : 850,508 856,540 852,570
band 15 17 rose pink .85 : 722,534 728,572 736,612 744,656
band 17 13 rose pink .85 : 854,566 858,600 872,628 889,648
band 14 15 rose pink .8 : 814,560 830,600 838,650 830,704
band 17 24 rose pink .8 : 776,596 758,632 758,686 768,742 770,790
fill 5 rose pink .6 : 736,690 758,700 776,728 792,746 778,768 780,812 764,840 748,810 744,750
band 8 6 lime mint .7 : 766,572 776,592 790,604
band 12 8 sky blue .55 : 778,505 794,518 802,506 790,500 784,512
band 9 7 red coral .6 : 828,478 836,488 842,500
drip 9 9 rose pink : 760,800 757,870 752,950 744,1034
drip 10 7 mauve pink : 780,805 779,890 770,980 757,1038
bead 6 rose : 742,800 732,836 729,880 727,952
drip 10 7 pink rose : 833,690 835,740 838,805
band 9 6 blue deep .7 : 812,696 814,750 822,800 826,836
band 6 2 blue deep .6 : 838,816 822,822 802,836
line 2.6 blue .75 : 648,532 668,544 682,580 700,620 714,664
line 2.6 sky .75 : 688,556 704,598 722,640 736,702
line 2.4 blue .7 : 742,636 738,680 748,722
line 2.4 blue .7 : 762,652 780,640 797,625 816,640 823,692 834,720
line 3.4 sky .8 : 750,826 748,866 764,912 770,956 760,990
line 2.4 sky .8 : 764,366 758,392 772,408 806,414
line 5 blue .6 : 700,474 712,484 722,474 712,462 706,470
line 1.8 white .8 : 667,402 674,376 672,354 694,336
line 1.8 white .8 : 685,384 700,360 705,345 720,330
line 1.8 white .75 : 700,352 712,368 735,372 749,352 748,334
line 2 white .8 : 754,384 758,400 775,411 800,413
line 1.8 white .7 : 648,440 642,466 648,490
line 2 white .55 : 726,560 738,600 750,650 744,700
line 2 white .55 : 800,570 822,606 832,660
line 2 white .6 : 852,640 846,690 856,740 868,780
line 1.3 white .7 : 778,752 790,776 796,800 806,826
line 1.3 white .7 : 836,720 842,770 846,808 850,846
line 3 ice .6 : 856,504 872,500 884,512
line 5 mint .6 : 880,560 870,580 878,600
star 16 : 825,405
star 8 : 790,383 845,547 850,846 830,850 752,372
dots 8 : 757,948 740,940 766,940 778,950 742,968 776,976 764,1000 748,1008 758,820 762,834 676,440 688,400
dots 6 : 796,764 792,780 804,792 802,820 838,430 844,456 812,366 832,360 836,376 800,360 735,990 770,1010 782,930 852,700 860,672 742,430 770,960
`,
  GREEN: `
fill 3 lime lime .8 : 186,592 215,592 229,620 233,680 226,718 250,728 268,745 264,768 240,766 212,752 204,716 202,680 196,640
band 12 12 lime mint .85 : 168,670 186,652 204,640 216,618
band 14 11 lime mint .9 : 222,732 190,742 160,762 120,781
band 11 9 lime mint .9 : 250,758 230,790 204,822 166,866
band 13 9 rose lime .8 : 150,718 170,706 184,690 192,712 208,722
band 12 8 lime lime .9 : 268,746 270,790 264,850 258,936
fill 6 coral rose .45 : 186,592 210,590 214,606 192,610
fill 8 coral rose .45 : 250,730 266,744 262,764 248,750
fill 1.5 green green .8 : 204,650 214,642 227,650 226,668 210,676 202,664
hole 2 : 206,744 226,740 240,752 222,756
hole 3 : 176,634 194,622 198,640 182,648
hole 3 : 196,664 200,690 188,682
line 5 ice .6 : 240,764 214,796 208,830 180,850 160,880 152,920
line 3 white .6 : 180,850 168,880 178,900 172,920
line 3 white .6 : 200,850 184,880 190,896 176,914
line 3 white .7 : 228,528 224,556 208,560 214,584 240,582 246,564 234,560
line 2.4 white .7 : 236,590 250,622 240,650 258,672 244,692 256,712
line 2 white .5 : 200,592 212,600 226,616
bolt 2 white : 258,934 265,962 250,984 238,990 241,1008 230,1032
bolt 2 white : 265,962 268,1000 256,1022 266,1042 256,1064 262,1084 250,1100
bolt 1.6 white : 268,1000 274,1022 270,1034
bolt 1.4 white : 210,1046 216,1072 228,1080 238,1108
star 12 : 171,822 165,945 154,780
dots 5 : 180,762 192,766 202,762 184,780 200,778 212,770 170,838 178,842 188,830 182,812 162,860
dots 10 : 234,944 246,896 250,910
`,
  HEART: `
fill 2 pink rose .92 : 974,768 955,749 935,745 919,760 915,785 925,812 945,832 974,832
fill 2 hot rose .92 : 973,768 990,749 1010,743 1030,758 1040,785 1040,808 1024,826 1000,836 973,832
fill 2 rose coral .85 : 972,836 942,838 920,856 912,880 925,896 950,902 972,897
fill 2 rose rose .85 : 980,836 1010,830 1032,842 1036,880 1020,906 995,908 980,892
hole 2 : 954,792 962,784 966,805 962,822 948,820
hole 2 : 989,776 1005,769 1022,784 1018,803 998,811 987,795
hole 2 : 1010,828 1022,840 1007,843
hole 2 : 994,863 1010,860 1015,875 1005,893 992,891
hole 2 : 938,884 948,882 950,894 942,896
band 9 14 cream white .9 : 976,820 976,868 974,912
fill 3 mint lime .92 : 955,912 988,904 986,950 976,1012 966,1016 962,976 950,1012 944,1006 945,950 938,924
band 6 8 lime lime .8 : 984,905 996,922 994,936
drip 6 6 lime green : 942,1008 934,1036 926,1062
line 2 white .75 : 974,766 955,746 934,742 915,760 911,786 922,814
line 2 white .75 : 974,766 992,746 1012,740 1033,756 1043,786 1042,810
line 2 white .7 : 934,834 914,852 908,882 922,898
line 2.4 white .7 : 1036,840 1040,880 1028,920 1014,950
line 1.8 white .6 : 948,830 962,850 972,880
line 2 white .5 : 986,850 1000,846 1012,852
line 3 mint .45 : 908,810 900,840 912,860
line 3 mint .5 : 942,960 920,948 908,924
line 3 mint .5 : 940,990 916,970 904,950
line 3 mint .5 : 982,980 1000,960 1004,930
line 2 white .5 : 890,1010 920,1030 940,1050
line 2 white .5 : 1010,1000 985,1030 972,1068
line 2 white .4 : 930,1026 955,1034 980,1022
star 12 : 1024,742 977,844 1012,762
dots 7 : 932,770 958,775 930,792 988,770 1000,760 1024,782 940,860 952,868 965,858 924,882 1026,858 1002,850 914,740
`,
};
for (const k in PARTS) PARTS[k] = PARTS[k].trim().split('\n').map((l) => { const [a, b] = l.split(' : '), [tool, ...n] = a.split(' '); return { tool, n: n.map((v) => (isNaN(v) ? v : Number(v))), at: b.split(' ').map((p) => p.split(',').map(Number)) }; });

/** A smooth line through some places, as a run of short pieces. */
function smooth(at, round) {
  const n = at.length, r = [], P = (i) => (round ? at[(i + n) % n] : at[clamp(i, 0, n - 1)]);
  for (let i = 0; i < (round ? n : n - 1); i++) { const a = P(i - 1), b = P(i), c = P(i + 1), d = P(i + 2); for (let k = 0; k < 6; k++) { const t = k / 6; r.push([0, 1].map((e) => 0.5 * (2 * b[e] + (c[e] - a[e]) * t + (2 * a[e] - 5 * b[e] + 4 * c[e] - d[e]) * t * t + (3 * b[e] - a[e] - 3 * c[e] + d[e]) * t * t * t))); } }
  r.push(P(round ? 0 : n - 1)); return r;
}

/** One part of the hoodie being painted. Its colours are kept apart from how thick they lie, so that nothing goes dark where the paint thins out. */
class Panel {
  constructor({ panel: [, , w, h], from, size }) { Object.assign(this, { w, h, from, size }); this.px = new Float32Array(w * h * 4).fill(210); for (let o = 3; o < w * h * 4; o += 4) this.px[o] = 0; }
  put(o, c, s) { if (s <= 0.002) return; const { px } = this, a = px[o + 3], b = s + a * (1 - s), f = s / b; px[o] += (c[0] - px[o]) * f; px[o + 1] += (c[1] - px[o + 1]) * f; px[o + 2] += (c[2] - px[o + 2]) * f; px[o + 3] = b; }
  /** Go over every spot in a box of the photo, as the part being painted sees it. `T` puts it somewhere else, larger or smaller, or turned round. */
  over(x0, y0, x1, y1, T, each) {
    const { w, h, from, size } = this, s = T.flip ? -1 : 1, X = (x) => (((x - T.of[0]) * T.k * s + T.to[0] - from[0]) / size[0]) * w, Y = (y) => (((y - T.of[1]) * (T.tall || T.k) + T.to[1] - from[1]) / size[1]) * h;
    const a = max(0, floor(min(X(x0), X(x1)))), b = min(w - 1, Math.ceil(max(X(x0), X(x1)))), c = max(0, floor(Y(y0))), d = min(h - 1, Math.ceil(Y(y1))), kx = size[0] / w / T.k * s, ky = size[1] / h / (T.tall || T.k), ox = (from[0] - T.to[0]) / T.k * s + T.of[0], oy = (from[1] - T.to[1]) / (T.tall || T.k) + T.of[1];
    for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) each((i + 0.5) * kx + ox, (j + 0.5) * ky + oy, (j * w + i) * 4);
  }
  /** The soft spray all round, cut off at the edges of a box. */
  haze([x0, y0, x1, y1], T, a = 1) {
    const c = [0, 0, 0, 0];
    this.over(x0, y0, x1, y1, T, (x, y, o) => { haze(x, y, c); if (!c[3]) return; const edge = T.within ? T.within(x, y) : step(0, 34, min(x - x0, x1 - x, y - y0, y1 - y)), swirl = mist(x * 0.045 + 3 * mist(x * 0.02, y * 0.02), y * 0.035 + 7), grain = 0.90 + 0.20 * rnd(o & 4095, o >> 12); const w = step(0.55, 0.9, swirl) * 0.30 * c[3]; for (let k = 0; k < 3; k++) c[k] += (250 - c[k]) * w; this.put(o, c, clamp((0.35 * c[3] + 0.65 * step(0.10, 0.85, c[3])) * grain * edge * a)); });
  }
  /** How far every spot in reach of a line is from it, and how far along. */
  near(line, far, T, each) {
    const xs = line.map((p) => p[0]), ys = line.map((p) => p[1]), n = line.length - 1, long = [0]; for (let i = 0; i < n; i++) long.push(long[i] + hypot(line[i + 1][0] - line[i][0], line[i + 1][1] - line[i][1])); const all = long[n] || 1;
    // Sorted into strips, so that each spot only asks the pieces beside it.
    const y0 = min(...ys) - far, S = 8, rows = Array.from({ length: Math.ceil((max(...ys) + far - y0) / S) + 1 }, () => []); for (let i = 0; i < n; i++) for (let r = max(0, floor((min(ys[i], ys[i + 1]) - far - y0) / S)); r <= min(rows.length - 1, floor((max(ys[i], ys[i + 1]) + far - y0) / S)); r++) rows[r].push(i);
    this.over(min(...xs) - far, y0, max(...xs) + far, max(...ys) + far, T, (x, y, o) => {
      let best = far * far, at = -1; for (const i of rows[floor((y - y0) / S)] || []) { const [ax, ay] = line[i], bx = line[i + 1][0] - ax, by = line[i + 1][1] - ay, t = clamp(((x - ax) * bx + (y - ay) * by) / (bx * bx + by * by || 1)), d = (x - ax - bx * t) ** 2 + (y - ay - by * t) ** 2; if (d < best) { best = d; at = (long[i] + t * (long[i + 1] - long[i])) / all; } }
      if (at >= 0) each(sqrt(best), at, x, y, o);
    });
  }
  /** A stroke isn't one flat colour: it takes up some of what is beneath it. */
  lay(o, c, s, take = 0.26) { const k = take * step(0.15, 0.7, this.px[o + 3]); for (let e = 0; e < 3; e++) c[e] += (this.px[o + e] - c[e]) * k; this.put(o, c, s); }
  spot(x, y, r, c, a, T) { this.over(x - r * 3, y - r * 3, x + r * 3, y + r * 3, T, (p, q, o) => this.put(o, c, a * exp(-((p - x) ** 2 + (q - y) ** 2) / (r * r * 0.9)))); }
  draw(list, T) {
    const c = [0, 0, 0], tint = (a, b, t, x, y) => { const m = 0.16 * step(0.5, 0.95, mist(x * 0.06 + 40, y * 0.045)); for (let k = 0; k < 3; k++) { const v = mix(a[k], b[k], t); c[k] = v + (250 - v) * m; } return c; };
    for (const [at_, { tool, n, at }] of list.entries()) {
      if (tool === 'hole' || tool === 'fill') {
        const L = smooth(at, true), soft = n[0], xs = L.map((p) => p[0]), ys = L.map((p) => p[1]), x0 = min(...xs) - soft * 2, y0 = min(...ys) - soft * 2, x1 = max(...xs) + soft * 2, y1 = max(...ys) + soft * 2, m = L.length - 1, a = INK[n[1]], b = INK[n[2]];
        this.over(x0, y0, x1, y1, T, (x, y, o) => {
          let best = 1e9, odd = false; for (let i = 0; i < m; i++) { const [ax, ay] = L[i], [ex, ey] = L[i + 1], bx = ex - ax, by = ey - ay, t = clamp(((x - ax) * bx + (y - ay) * by) / (bx * bx + by * by || 1)), d = (x - ax - bx * t) ** 2 + (y - ay - by * t) ** 2; if (d < best) best = d; if ((ay > y) !== (ey > y) && x < (bx * (y - ay)) / by + ax) odd = !odd; }
          const s = step(-soft, soft, (odd ? 1 : -1) * sqrt(best)); if (!s) return;
          if (tool === 'hole') this.px[o + 3] *= 1 - s * (0.84 - 0.34 * mist(x * 0.12, y * 0.10)); else { const rim = exp(-sqrt(best) / 5), q = tint(a, b, clamp((y - y0) / (y1 - y0)), x, y); for (let k = 0; k < 3; k++) q[k] += (250 - q[k]) * 0.20 * (1 - rim) * mist(x * 0.05 + 9, y * 0.06); this.lay(o, q, n[3] * s * mix(0.80, 1, rim)); }
        });
      } else if (tool === 'band') {
        const [w0, w1, i0, i1, a] = n; this.near(smooth(at), max(w0, w1) * 0.5 + 9, T, (d, t, x, y, o) => { const h = mix(w0, w1, t) * 0.5 * (0.93 + 0.16 * mist(x * 0.11 + at_, y * 0.11)); const q = tint(INK[i0], INK[i1], step(0.1, 0.9, t), x, y), m = 0.34 * exp(-((d / (h * 0.55)) ** 2)) * mist(x * 0.07 + 5, y * 0.07 + at_); for (let k = 0; k < 3; k++) q[k] += (252 - q[k]) * m; this.lay(o, q, a * mix(0.84, 1.05, mist(x * 0.05 + at_ * 3, y * 0.05)) * max(step(h + 1.1, h - 1.6, d), 0.26 * exp(-max(d - h, 0) / 3.5))); });
      } else if (tool === 'drip') {
        const [w0, w1, i0, i1] = n; this.near(smooth(at), max(w0, w1) * 0.5 + 9, T, (d, t, x, y, o) => { const h = mix(w0, w1, t) * 0.5 * (0.86 + 0.28 * mist(3 + at_, y * 0.035)) * mix(1, 1.18, step(0.93, 0.99, t)), in_ = step(h + 0.7, h - 0.7, d); this.lay(o, tint(INK[i0], INK[i1], t, x, y), 0.97 * max(in_, 0.16 * exp(-max(d - h, 0) / 4))); if (in_) this.put(o, INK.white, in_ * 0.28 * exp(-(((d - h * 0.2) / (h * 0.35)) ** 2)) * mist(x * 0.4, y * 0.05)); });
      } else if (tool === 'line' || tool === 'bolt') {
        const wide = n[0], ink = INK[n[1]], a = n[2] ?? 0.85; this.near(tool === 'bolt' ? at : smooth(at), wide * 4 + 2, T, (d, t, x, y, o) => { const end = 0.25 + 0.75 * min(1, 7 * min(t, 1 - t)), h = wide * 0.55 * end; this.put(o, ink, a * end * (0.75 + 0.4 * mist(t * 9, at_)) * max(exp(-((d / h) ** 2)), 0.34 * exp(-d / (wide * 1.3)))); });
      } else if (tool === 'star') {
        const r = n[0]; for (const [x, y] of at) { this.spot(x, y, r * 0.75, INK.ice, 0.55, T); this.spot(x, y, r * 0.28, INK.white, 1, T); this.over(x - r * 1.7, y - r * 1.7, x + r * 1.7, y + r * 1.7, T, (p, q, o) => { const a = abs(p - x), b = abs(q - y), u = abs(a - b) * 0.707, v = (a + b) * 0.707, ray = max(exp(-min(a, b) * 2.0 - (max(a, b) / r) ** 2 * 1.4), 0.7 * exp(-u * 2.2 - (v / (r * 0.7)) ** 2 * 1.6)); this.put(o, INK.white, 0.85 * ray); }); }
      } else if (tool === 'dots') { at.forEach(([x, y], i) => { const r = n[0] * mix(0.7, 1.2, rnd(x, y)); this.spot(x, y, r * 0.75, INK.ice, 0.50, T); this.spot(x, y, r * 0.38, INK.white, 0.85, T); }); }
      else if (tool === 'bead') { const [wide, ink] = n; this.near(smooth(at), wide, T, (d, t, x, y, o) => { const h = wide * 0.5 * mix(0.35, 1.1, abs(sin(t * 17 + 2 * sin(t * 9)))); this.put(o, INK[ink], 0.92 * step(h + 0.8, h - 0.8, d)); }); }
    }
  }
}

/** The fine overspray: tiny specks and soft stars scattered about, thicker where there is paint near. */
function specks(p, box, n, seed) { const T = { of: [0, 0], to: [0, 0], k: 1 }; for (let i = 0; i < n; i++) { const x = mix(box[0], box[2], rnd(i, seed)), y = mix(box[1], box[3], rnd(i, seed + 1)), r = mix(0.7, 2.6, rnd(i, seed + 2) ** 3); p.spot(x, y, r, INK.white, 0.75 * rnd(i, seed + 3) + 0.2, T); if (r > 2) p.spot(x, y, r * 2.4, INK.ice, 0.25, T); } }

const AS = { of: [0, 0], to: [0, 0], k: 1 }, BACK = [270, 300, 910, 1124], ON = { green: [104, 520, 284, 1108], heart: [878, 700, 1050, 1070] };
/** Paints all of it. */
export function spray() {
  const out = new Uint8Array(SIZE * SIZE * 4), P = {};
  { const p = (P.back = new Panel(PANELS.back)); p.haze(BACK, { ...AS, within: (x, y) => step(0, 14, min(x - 274 - 26 * step(600, 720, y), 908 - 42 * step(640, 760, y) - x)) * step(1124, 1080, y) }); for (const k of ['LEFT', 'RIGHT', 'MID']) p.draw(PARTS[k], AS); specks(p, [300, 340, 880, 1000], 120, 3); }
  { const p = (P.front = new Panel(PANELS.front)); p.haze([716, 320, 912, 1080], FRONT.left); p.haze([270, 360, 545, 1080], FRONT.right); p.draw(PARTS.RIGHT, FRONT.left); p.draw(PARTS.LEFT, FRONT.right); p.haze([540, 540, 735, 1130], FRONT.mid, 0.9); p.draw(PARTS.MID.filter(({ at }) => at[0][1] > 560), FRONT.mid); p.haze(ON.heart, FRONT.heart); p.draw(PARTS.HEART, FRONT.heart); specks(p, [300, 360, 880, 1000], 120, 13); }
  // Each sleeve has its own from the photo behind, and the other one's round in front.
  { const p = (P.left = new Panel(PANELS.left)), T = { of: [964, 880], to: [67, 850], k: 0.88 }; p.haze(ON.green, AS); p.draw(PARTS.GREEN, AS); p.haze(ON.heart, T); p.draw(PARTS.HEART, T); specks(p, [-50, 520, 320, 1060], 60, 23); }
  { const p = (P.right = new Panel(PANELS.right)), T = { of: [200, 800], to: [1116, 800], k: 0.88 }; p.haze(ON.heart, AS); p.draw(PARTS.HEART, AS); p.haze(ON.green, T); p.draw(PARTS.GREEN, T); specks(p, [860, 520, 1230, 1060], 60, 33); }
  // The hood: a blue cloud of stars over the crown, and pink and purple towards the back.
  { const p = (P.hood = new Panel(PANELS.hood)), soft = (x, y, r, ink, a) => p.spot(x, y, r, INK[ink], a, AS); for (const [x, y, r, ink, a] of [[262, 250, 44, 'deep', 0.40], [286, 226, 24, 'blue', 0.45], [228, 268, 26, 'sky', 0.25], [170, 200, 24, 'lilac', 0.18], [330, 290, 26, 'plum', 0.22], [250, 480, 40, 'plum', 0.42], [230, 524, 26, 'mauve', 0.42], [278, 540, 24, 'mauve', 0.36], [250, 572, 22, 'pink', 0.50], [160, 420, 24, 'plum', 0.18], [360, 456, 26, 'plum', 0.16]]) soft(x, y, r, ink, a);
    const at = (s) => s.split(' ').map((q) => q.split(',').map(Number)); p.draw([{ tool: 'star', n: [16], at: at('268,232 236,520') }, { tool: 'star', n: [10], at: at('224,256 296,286 270,560 170,206 360,300') }, { tool: 'dots', n: [9], at: at('250,212 286,204 300,240 246,288 216,300 320,262 250,470 282,500 212,490 236,556 150,410 380,450 404,204') }, { tool: 'line', n: [2, 'white', 0.5], at: at('176,214 196,240 188,268 210,290') }, { tool: 'line', n: [2, 'pale', 0.6], at: at('212,540 228,556 250,560 268,580') }], AS); specks(p, [90, 150, 420, 620], 90, 43); }
  for (const k in P) { const { px, w, h } = P[k], [x0, y0] = PANELS[k].panel; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const a = (j * w + i) * 4, o = ((y0 + j) * SIZE + x0 + i) * 4; for (let c = 0; c < 4; c++) out[o + c] = c < 3 ? px[a + c] : clamp(px[a + 3]) * 255; } }
  return { data: out, width: SIZE, height: SIZE };
}
