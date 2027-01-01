#!/usr/bin/env python3
"""Reproduce and validate the Scholar university catalog (Python >= 3.10, no packages).

From the repository root:
  python -B tools/scholar-schools.py --check
  python -B tools/scholar-schools.py --check --ror PATH_TO_ZIP
  python -B tools/scholar-schools.py --write --ror PATH_TO_ZIP  # new output only

Use the unmodified v2.17-2026-12-14-ror-data.zip, outside the repository:
https://doi.org/10.5281/zenodo.25205091 . No network or account access here.
--check without the zip checks schema + identities + local edits. With the zip
it also reproduces every field, sort order and byte. --write never replaces a file.

Provenance (catalog curation 2027-01-01; this is NOT a ranking):
* Research Organization Registry (ROR), organization metadata, CC0:
  https://ror.org/about/terms/ . Active education records identified by ROR ID.
* Wikidata, structured data CC0: https://www.wikidata.org/wiki/Wikidata:Licensing
  SELECT ?entity ?slug ?ror WHERE { ?entity wdt:P5584 ?slug ; wdt:P6782 ?ror. }
  Frozen below: exact ROR ID AND corresponding QID in ROR, not name similarity.
  ! marks separately reviewed profile keys (www.topuniversities.com/universities/
  + key), including renamed institutions. These are lookup keys, not live links.
* Chinese translations, common abbreviations, disambiguation and search terms:
  editorial. English school-name hints for interoperability are drawn from open
  names or short forms. No ranking, person, CSRankings dataset or code included.
  CSRankings by Emery Berger: https://csrankings.org/faq.html . An empty key
  means no verified mapping, not a statement about ranking or eligibility.
"""
import argparse
import csv
import hashlib
import io
import json
import re
from datetime import date
from pathlib import Path
from urllib.parse import urlsplit
from zipfile import ZipFile

OUTPUT = Path(__file__).resolve().parents[1] / "scholar" / "schools.json"
ZIP_SHA256 = "7811484f69ecc2db94d1ecf2f74a7a6e82d0103722295c36094cda9c996392e8"
PREFIX = "https://ror.org/"
COUNTRIES = dict(p.split(":") for p in (
    "US:美国 CA:加拿大 GB:英国 AU:澳大利亚 NZ:新西兰 SG:新加坡 CN:中国 HK:中国香港 "
    "MO:中国澳门 TW:中国台湾 JP:日本 KR:韩国 DE:德国 CH:瑞士 NL:荷兰 IN:印度 "
    "FI:芬兰 IE:爱尔兰 FR:法国 BE:比利时 SE:瑞典 DK:丹麦 IT:意大利 MY:马来西亚 AE:阿联酋"
).split())
# Use the English variant instead of the registry's non-English default where available.
ENGLISH = {
    "0161xgx34": "University of Montreal", "04sjchr03": "Laval University",
    "02s376052": "Swiss Federal Institute of Technology in Lausanne",
    "05591te55": "Ludwig Maximilian University Munich", "01nffqt88": "Polytechnic University of Milan",
    "03xjwb503": "University of Paris-Saclay", "02en5vm52": "Sorbonne University",
}
# Reviewed HTTPS canonical destinations / replacements for obsolete deep links.
SITES = {
    "03angcq70": "https://www.birmingham.ac.uk/", "01v29qb04": "https://www.durham.ac.uk/",
    "00zdnkx70": "https://www.nthu.edu.tw/", "01rxvg760": "https://www.nju.edu.cn/",
    "01yc7t268": "https://washu.edu/",
}

# ROR | Wikidata | Chinese | search aliases | QS profile key | English hint (= name)
# Order is a discovery shelf, NOT rank order. Do not join rows by abbreviation.
SELECTION = """\
042nb2s44|Q49108|麻省理工学院|MIT;麻省理工;麻理;Massachusetts Tech;麻省理工學院;MSLG|massachusetts-institute-technology-mit|Massachusetts Inst. of Technology
00f54p054|Q41506|斯坦福大学|Stanford;史丹佛大學;斯坦福;斯坦福大學|stanford-university|=
05x2bcf33|Q190080|卡内基梅隆大学|CMU;卡梅;卡耐基梅隆大学;卡内基梅隆;卡内基·梅隆大学|carnegie-mellon-university|=
01an7q238|Q168756|加州大学伯克利分校|UCB;UC Berkeley;Cal Berkeley;伯克利;加州伯克利;加州大学柏克莱分校;加州大學柏克萊分校|university-california-berkeley-ucb|Univ. of California - Berkeley
01aff2v68|Q1049470|滑铁卢大学|Waterloo;UWaterloo;UW;滑铁卢;滑鐵盧大學;滑大|university-waterloo|=
03rmrcq20|Q391028|不列颠哥伦比亚大学|UBC;英属哥伦比亚大学;英屬哥倫比亞大學;英属哥大;卑诗大学;英属不列颠哥伦比亚大学;University of British Columbia Vancouver|university-british-columbia|=
03dbr7087|Q180865|多伦多大学|UofT;U of Toronto;UToronto;多大;多倫多大學;U of T;UT|university-toronto|=
05a28rw58|Q11942|苏黎世联邦理工学院|ETH;ETHZ;ETH Zürich;苏黎世联邦理工;苏黎世理工;Swiss Federal Institute of Technology Zurich;Eidgenössische Technische Hochschule Zürich|!eth-zurich|=
052gg0110|Q34433|牛津大学|Oxford;Oxon;牛津;牛津大學;Oxford University|university-oxford|=
013meh722|Q35794|剑桥大学|Cambridge;剑桥;劍橋大學;Cambridge University|university-cambridge|=
041kmwe10|Q189022|帝国理工学院|Imperial;ICL;IC;伦敦帝国理工学院;帝国理工;帝國理工學院|imperial-college-london|=
01tgyzw49|Q738236|新加坡国立大学|NUS;新国立;新加坡国大;新加坡國立大學;新加坡国立|national-university-singapore-nus|=
02e7b5302|Q721064|南洋理工大学|NTU;NTU Singapore;南洋理工;新加坡南洋理工大学;南洋理工大學;Nanyang Technological University Singapore|nanyang-technological-university-singapore-ntu|=
02zhqgq86|Q15568|香港大学|HKU;港大;香港大學;The University of Hong Kong|university-hong-kong|=
00q4vv597|Q1333303|香港科技大学|HKUST;港科大;香港科技大學;港科技;The Hong Kong University of Science and Technology|hong-kong-university-science-technology|HKUST
00t33hh48|Q15570|香港中文大学|CUHK;港中文;香港中文大學;港中大;The Chinese University of Hong Kong|chinese-university-hong-kong-cuhk|=
03cve4549|Q16955|清华大学|THU;清华;清華大學;清北;Tsinghua;Qinghua;QHDX;QH;THU Beijing|tsinghua-university|=
02v51f717|Q16952|北京大学|PKU;北大;清北;Beida;Beijing University;Peking;BJDX;BD|peking-university|=
00a2xv884|Q197543|浙江大学|ZJU;浙大;Zheda;浙江大學;ZJDX|zhejiang-university|=
01ej9dk98|Q319078|墨尔本大学|UniMelb;Melbourne;墨大;墨爾本大學|university-melbourne|University of Melbourne
046rm7j60|Q174710|加州大学洛杉矶分校|UCLA;UC Los Angeles;加州洛杉矶;加州大學洛杉磯分校;加州大学洛杉矶|university-california-los-angeles-ucla|Univ. of California - Los Angeles
0168r3w48|Q622664|加州大学圣迭戈分校|UCSD;UC San Diego;加州大学圣地亚哥分校;加州大学圣迭哥分校;加州圣地亚哥;加州大学圣地亚哥|university-california-san-diego-ucsd|Univ. of California - San Diego
05rrcem69|Q129421|加州大学戴维斯分校|UCD;UC Davis;UCDavis;加州大学戴维斯|university-california-davis|Univ. of California - Davis
04gyf1771|Q868421|加州大学欧文分校|UCI;UC Irvine;加州大学尔湾分校;加州大学欧文|university-california-irvine|Univ. of California - Irvine
02t274463|Q263064|加州大学圣塔芭芭拉分校|UCSB;UC Santa Barbara;加州大学圣巴巴拉分校;加州大学圣塔芭芭拉|university-california-santa-barbara-ucsb|Univ. of California - Santa Barbara
03s65by71|Q1047293|加州大学圣克鲁兹分校|UCSC;UC Santa Cruz;加州大学圣克鲁斯分校|university-california-santa-cruz|Univ. of California - Santa Cruz
03nawhv43|Q1075148|加州大学河滨分校|UCR;UC Riverside;加州大学河畔分校|university-california-riverside|Univ. of California - Riverside
00d9ah105|Q1728622|加州大学默塞德分校|UCM;UC Merced;加州大学美熹德分校|!university-california-merced|Univ. of California - Merced
043mz5j54|Q1061104|加州大学旧金山分校|UCSF;UC San Francisco;加州大学三藩市分校|university-california-san-francisco|
03vek6s52|Q13371|哈佛大学|Harvard;哈佛;哈佛大學|harvard-university|=
00hx57361|Q21578|普林斯顿大学|Princeton;普林斯顿;普林斯頓大學|princeton-university|=
03v76x132|Q49112|耶鲁大学|Yale;耶鲁;耶魯大學|yale-university|=
05dxps055|Q161562|加州理工学院|Caltech;CIT;加州理工;加州理工學院|california-institute-technology-caltech|California Inst. of Technology
00b30xv10|Q49117|宾夕法尼亚大学|UPenn;Penn;宾大;宾夕法尼亚;賓夕法尼亞大學|university-pennsylvania|=
05bnh6r87|Q49115|康奈尔大学|Cornell;康奈尔;康乃尔大学|cornell-university|=
00hj8s172|Q49088|哥伦比亚大学|Columbia;哥大;哥倫比亞大學;Columbia University in the City of New York|columbia-university|=
05gq02987|Q49114|布朗大学|Brown;布朗|brown-university|=
049s0rh22|Q49116|达特茅斯学院|Dartmouth;达特茅斯大学|dartmouth-college|=
0190ak572|Q49210|纽约大学|NYU;纽大;紐約大學|new-york-university-nyu|=
024mw5h28|Q131252|芝加哥大学|UChicago;芝大;芝加哥大學|university-chicago|=
000e0be47|Q309350|西北大学（美国）|Northwestern;NU;美国西北大学|northwestern-university|=
00py81415|Q168751|杜克大学|Duke;杜克|duke-university|=
00za53h95|Q193727|约翰斯·霍普金斯大学|JHU;Johns Hopkins;约翰霍普金斯大学;约翰斯霍普金斯大学;霍普金斯|johns-hopkins-university|=
01zkghx44|Q864855|佐治亚理工学院|Georgia Tech;GaTech;GT;乔治亚理工学院;佐治亚理工|georgia-institute-technology|=
047426m28|Q457281|伊利诺伊大学厄巴纳-香槟分校|UIUC;U of I;Illinois Urbana Champaign;伊利诺伊大学香槟分校;伊利诺伊大学厄巴纳香槟分校;伊利诺伊香槟;伊利诺伊大学厄巴纳-香槟|university-illinois-urbana-champaign|Univ. of Illinois at Urbana-Champaign
00jmfr291|Q230492|密歇根大学安娜堡分校|UMich;UM;密歇根大学;密大;University of Michigan Ann Arbor|!university-michigan-ann-arbor|=
00cvxb145|Q219563|华盛顿大学|UW;UW Seattle;UDub;西雅图华盛顿大学;华盛顿大学西雅图分校;University of Washington Seattle|university-washington|=
00hj54h04|Q49213|得克萨斯大学奥斯汀分校|UT Austin;UTexas;德州大学奥斯汀分校;德克萨斯大学奥斯汀分校;得州大学奥斯汀分校|university-texas-austin|University of Texas at Austin
02dqehb95|Q217741|普渡大学|Purdue;普渡|purdue-university|Purdue University
01y2jtd41|Q838330|威斯康星大学麦迪逊分校|UW Madison;UWisc;威斯康星麦迪逊|university-wisconsin-madison|University of Wisconsin - Madison
047s2c258|Q503415|马里兰大学帕克分校|UMD;UMCP;马里兰大学;马里兰大学学院公园分校|university-maryland-college-park|Univ. of Maryland - College Park
03taz7m60|Q4614|南加州大学|USC;南加大;南加利福尼亚大学|university-southern-california|=
05qwgg493|Q49110|波士顿大学|BU;波大;Boston U|boston-university|=
04t5xt781|Q37548|东北大学（美国）|NEU;美国东北大学;Northeastern|northeastern-university|=
008zs3103|Q842909|莱斯大学|Rice;莱斯|rice-university|=
02vm5rt34|Q29052|范德堡大学|Vanderbilt;范德比尔特大学|vanderbilt-university|=
01yc7t268|Q777403|圣路易斯华盛顿大学|WashU;WUSTL;Washington University in St Louis;华盛顿大学圣路易斯分校|washington-university-st-louis|=
03czfpz43|Q621043|埃默里大学|Emory;埃默里;艾默里大学|emory-university|=
0130frc33|Q192334|北卡罗来纳大学教堂山分校|UNC;UNC Chapel Hill;北卡教堂山|university-north-carolina-chapel-hill|
0153tk833|Q213439|弗吉尼亚大学|UVA;维吉尼亚大学|university-virginia|=
04p491231|Q739627|宾夕法尼亚州立大学|PSU;Penn State;宾州州立大学|pennsylvania-state-university|=
00rs6vg23|Q309331|俄亥俄州立大学|OSU;Ohio State;俄州大|ohio-state-university|Ohio State University
01f5ytq51|Q49212|得克萨斯农工大学|TAMU;Texas A&M;德州农工大学;德克萨斯农工大学|texas-am-university|=
017zqws13|Q238101|明尼苏达大学双城分校|UMN;Minnesota Twin Cities;明尼苏达大学||=
02y3ad647|Q501758|佛罗里达大学|UF;佛大|university-florida|=
03efmqc40|Q670897|亚利桑那州立大学|ASU;亚利桑那州立|arizona-state-university|=
03m2x1q45|Q503419|亚利桑那大学|UArizona;UA|university-arizona|=
02ttsq026|Q736674|科罗拉多大学博尔德分校|CU Boulder;科罗拉多大学波德分校|university-colorado-boulder|=
02smfhw86|Q65379|弗吉尼亚理工大学|VT;弗吉尼亚理工学院暨州立大学|virginia-polytechnic-institute-state-university|=
05vt9qd57|Q499451|罗格斯大学|Rutgers;罗格斯大学新布朗斯维克分校;Rutgers New Brunswick|rutgers-university-new-brunswick|Rutgers University
05qghxh33|Q969850|纽约州立大学石溪分校|SBU;Stony Brook;石溪大学;SUNY Stony Brook|stony-brook-university-state-university-new-york|=
01y64my43|Q681025|纽约州立大学布法罗分校|UB;SUNY Buffalo;布法罗大学;水牛城大学|university-buffalo-suny|University at Buffalo
0072zz521|Q15142|马萨诸塞大学阿默斯特分校|UMass Amherst;麻省大学阿默斯特分校;麻省大学安默斯特分校|university-massachusetts-amherst|Univ. of Massachusetts Amherst
022kthw22|Q149990|罗切斯特大学|Rochester;罗彻斯特大学|university-rochester|=
00v4yb702|Q2140778|罗切斯特理工学院|RIT;罗彻斯特理工学院||Rochester Inst. of Technology
01rtyzb94|Q49211|伦斯勒理工学院|RPI;伦斯勒|rensselaer-polytechnic-institute|=
05abbep66|Q49119|布兰迪斯大学|Brandeis|brandeis-university|=
05wvpxv85|Q49120|塔夫茨大学|Tufts;塔夫兹大学|tufts-university|=
02n2fzt79|Q49118|波士顿学院|BC|boston-college|=
05vzafd60|Q333886|乔治城大学|Georgetown;乔治敦大学|georgetown-university|=
00y4zzh67|Q432637|乔治·华盛顿大学|GWU;George Washington;乔治华盛顿大学|george-washington-university|=
00mkhxb43|Q178848|圣母大学|Notre Dame;ND;美国圣母大学|university-notre-dame|=
051fd9666|Q1047060|凯斯西储大学|CWRU;Case Western|case-western-reserve-university|=
01an3r305|Q235034|匹兹堡大学|Pitt;匹大|university-pittsburgh|=
05hs6h993|Q270222|密歇根州立大学|MSU;密州大|michigan-state-university|=
02k40bc56|Q1079140|印第安纳大学伯明顿分校|IU Bloomington;IUB;印第安纳大学布卢明顿分校|indiana-university-bloomington|
04tj63d06|Q1132346|北卡罗来纳州立大学|NC State;NCSU;北卡州立大学|north-carolina-state-university|=
049emcs32|Q1781394|得克萨斯大学达拉斯分校|UT Dallas;UTD;德州大学达拉斯分校|university-texas-dallas|University of Texas at Dallas
03r0ha626|Q168515|犹他大学|U of Utah;Utah|university-utah|=
04qyvz380|Q498526|圣何塞州立大学|SJSU;圣荷西州立大学||
03ypqe447|Q992830|圣克拉拉大学|SCU;圣塔克拉拉大学||=
05ejpqr48|Q195046|伍斯特理工学院|WPI;伍斯特理工|worcester-polytechnic-institute|=
02z43xh36|Q657222|史蒂文斯理工学院|Stevens;斯蒂文斯理工学院|stevens-institute-technology|=
025r5qe02|Q617433|雪城大学|Syracuse;锡拉丘兹大学|syracuse-university|=
01pxwe438|Q201492|麦吉尔大学|McGill;麦吉尔;麦大;麥吉爾大學|mcgill-university|=
0160cpw27|Q640694|阿尔伯塔大学|UAlberta;U of A;阿尔伯塔;艾伯塔大学|university-alberta|=
0213rcc28|Q201603|西蒙菲莎大学|SFU;西蒙弗雷泽大学;西蒙·弗雷泽大学;西門菲莎大學|simon-fraser-university|=
02fa3aq29|Q632891|麦克马斯特大学|McMaster;Mac;麦马;麦克玛斯特大学|mcmaster-university|=
02y72wh86|Q1420038|女王大学|Queen's;QueensU;加拿大女王大学;皇后大学|queens-university-kingston|Queen’s University
02grkyz14|Q1144262|西安大略大学|Western;UWO;西大;韦仕敦大学|!western-university|=
03yjb2x39|Q1067471|卡尔加里大学|UCalgary;U of C;卡大|university-calgary|=
03c4mmv16|Q627969|渥太华大学|uOttawa;Université d'Ottawa;渥大|university-ottawa|=
0161xgx34|Q392189|蒙特利尔大学|UdeM;Université de Montréal;蒙大|universite-de-montreal|=
0420zvk78|Q326342|康考迪亚大学|Concordia;康科迪亚大学|concordia-university|=
04s5mat29|Q1458113|维多利亚大学|UVic;加拿大维多利亚大学|university-victoria|=
02qtvee93|Q1041737|卡尔顿大学|Carleton;卡尔顿|carleton-university|=
05fq50484|Q849751|约克大学（加拿大）|YorkU;加拿大约克大学|york-university|=
01e6qks80|Q579321|达尔豪斯大学|Dal;Dalhousie;戴尔豪斯大学|dalhousie-university|=
02gfys938|Q1191833|曼尼托巴大学|UManitoba;曼尼托巴|university-manitoba|=
05g13zd79|Q611723|多伦多都会大学|TMU;Ryerson University;瑞尔森大学|!toronto-metropolitan-university-formerly-ryerson-university|=
01gw3d370|Q2065769|温莎大学|UWindsor|university-windsor|=
01r7awg59|Q795988|圭尔夫大学|U of G;Guelph|university-guelph|=
010x8gc63|Q1514848|萨斯喀彻温大学|USask;萨省大学|university-saskatchewan|=
05nkf0n29|Q1112515|新不伦瑞克大学|UNB;新布伦瑞克大学|!university-new-brunswick|=
04haebc03|Q1895354|纽芬兰纪念大学|MUN;Memorial University|memorial-university-newfoundland|Memorial Univ. of Newfoundland
05f8d4e86|Q273619|蒙特利尔理工学院|PolyMTL||Polytechnique Montreal
04sjchr03|Q1067935|拉瓦尔大学|ULaval;Université Laval|universite-laval|Université Laval
02jx3x895|Q193196|伦敦大学学院|UCL;倫敦大學學院|!ucl|=
0220mzb33|Q245247|伦敦国王学院|KCL;伦敦大学国王学院|kings-college-london|=
0090zs177|Q174570|伦敦政治经济学院|LSE;伦敦政经;London School of Economics|london-school-economics-political-science-lse|
01nrxwf90|Q160302|爱丁堡大学|Edinburgh;爱大;愛丁堡大學|university-edinburgh|=
027m9bs27|Q230899|曼彻斯特大学|Manchester;曼大;曼彻斯特|university-manchester|=
01a77tt86|Q865528|华威大学|Warwick;华威|university-warwick|=
0524sp257|Q459506|布里斯托大学|Bristol;布大;布里斯托尔大学|university-bristol|=
00vtgdb53|Q192775|格拉斯哥大学|Glasgow;格大|university-glasgow|=
03angcq70|Q223429|伯明翰大学|Birmingham;伯大|university-birmingham|=
024mrxd33|Q503424|利兹大学|Leeds;利兹|university-leeds|=
05krs5044|Q823917|谢菲尔德大学|Sheffield;谢大|university-sheffield|=
01ryk1543|Q76473|南安普顿大学|Southampton;南安|university-southampton|=
01v29qb04|Q458393|杜伦大学|Durham;杜伦|durham-university|=
02wn5qz54|Q216273|圣安德鲁斯大学|St Andrews;圣安德鲁斯|university-st-andrews|=
01ee9ar58|Q472316|诺丁汉大学|Nottingham;诺大|university-nottingham|=
026zzn846|Q195668|伦敦玛丽女王大学|QMUL;伦敦大学玛丽女王学院|queen-mary-university-london|=
002h8g185|Q1422458|巴斯大学|Bath;巴斯|university-bath|=
04m01e293|Q967165|约克大学（英国）|York;英国约克大学|university-york|=
03yghzc09|Q1414861|埃克塞特大学|Exeter;埃克塞特|university-exeter|=
04xs57h96|Q499510|利物浦大学|Liverpool;利大|university-liverpool|=
01kj2bm70|Q837164|纽卡斯尔大学|Newcastle;英国纽卡斯尔大学|newcastle-university|=
03kk7td41|Q1035745|卡迪夫大学|Cardiff;卡迪夫|cardiff-university|=
04f2nsd36|Q262854|兰卡斯特大学|Lancaster;兰卡斯特|lancaster-university|=
00hswnk62|Q877925|贝尔法斯特女王大学|QUB;英国女王大学|queens-university-belfast|=
00ks66431|Q546976|萨里大学|Surrey|university-surrey|=
0384j8v12|Q487556|悉尼大学|USyd;Sydney;悉大;雪梨大学;雪梨大學|university-sydney|University of Sydney
03r8z3t63|Q734764|新南威尔士大学|UNSW;新南威爾士大學;新南;新南威尔士;University of New South Wales|university-new-south-wales-unsw-sydney|UNSW
019wvm592|Q127990|澳大利亚国立大学|ANU;澳国立;澳洲国立大学|australian-national-university|=
02bfwt286|Q598841|莫纳什大学|Monash;莫纳什;蒙纳士大学|monash-university|=
00rqy9422|Q866012|昆士兰大学|UQ;昆大;昆士兰|university-queensland|University of Queensland
047272k79|Q1517021|西澳大学|UWA;西澳|university-western-australia|University of Western Australia
028g18b61|Q123125135|阿德莱德大学|阿德莱德|adelaide-university|=
03f0f6041|Q1145731|悉尼科技大学|UTS;悉尼科技|university-technology-sydney|=
04ttjf776|Q1057890|皇家墨尔本理工大学|RMIT;墨尔本皇家理工大学|rmit-university|=
03pnv4752|Q1144750|昆士兰科技大学|QUT;昆科大|queensland-university-technology-qut|Queensland Univ. of Technology
01sf06y89|Q741082|麦考瑞大学|MQ;Macquarie;麦夸里大学|macquarie-university|=
02czsnj07|Q1180978|迪肯大学|Deakin;迪金大学|deakin-university|
03b94tp07|Q492467|奥克兰大学|Auckland;UoA;奥大|university-auckland|=
01jmxt844|Q1201513|奥塔哥大学|Otago;奥塔哥|university-otago|=
050qmg959|Q950609|新加坡管理大学|SMU;新大|singapore-management-university|=
05j6fvn87|Q11081251|新加坡科技设计大学|SUTD;新加坡科技与设计大学|!singapore-university-technology-design|SUTD
01v2c2791|Q7523022|新加坡理工大学|SIT;新加坡理工||
01s57k749|Q494179|新加坡社科大学|SUSS;新加坡社会科学大学||
0030zas98|Q1187271|香港理工大学|PolyU;HKPolyU;港理工;香港理工大學|hong-kong-polytechnic-university|The Hong Kong Polytechnic Univ.
03q8dnn23|Q787360|香港城市大学|CityU;CityUHK;港城大;香港城市大學|city-university-hong-kong|=
0145fw131|Q603686|香港浸会大学|HKBU;浸大;香港浸會大學;港浸会|hong-kong-baptist-university|=
0563pg902|Q1541161|岭南大学|LU;香港岭南大学;嶺南大學|lingnan-university-hong-kong|
000t0f062|Q5968342|香港教育大学|EdUHK;教大;香港教育大學|!education-university-hong-kong|
01r4q9n85|Q1563050|澳门大学|UM;澳大;澳門大學|university-macau|=
03jqs2n27|Q847993|澳门科技大学|MUST;澳科大;澳門科技大學|!macau-university-science-technology|MUST
05bqach95|Q32746|台湾大学|NTU;NTU Taiwan;台大;臺灣大學;國立臺灣大學;国立台湾大学;NTU Taipei|national-taiwan-university-ntu|=
00zdnkx70|Q43406|清华大学（新竹）|NTHU;国立清华大学;新竹清华大学;國立清華大學;台湾清华大学|national-tsing-hua-university|=
00se2k293|Q43401|阳明交通大学|NYCU;国立阳明交通大学;國立陽明交通大學|!national-yang-ming-chiao-tung-university|
0220qvk04|Q525169|上海交通大学|SJTU;上海交大;上交;上交大;SHJTDX;上海交通大學|shanghai-jiao-tong-university|=
013q1eq08|Q495015|复旦大学|FDU;复旦;Fudan;FDDX;復旦大學|fudan-university|=
04c4dkn09|Q1074103|中国科学技术大学|USTC;中科大;中国科大;ZKD;中国科技大学|university-science-technology-china|USTC
01rxvg760|Q683580|南京大学|NJU;南大;NJDX;南京大學;Nanda|nanjing-university|=
01yqg2h08|Q632558|哈尔滨工业大学|HIT;哈工大;HGD;哈工|harbin-institute-technology|=
017zhmm22|Q981237|西安交通大学|XJTU;西安交大;西交;西交大|xian-jiaotong-university|=
033vjfk17|Q1108197|武汉大学|WHU;武大;WHDX|wuhan-university|=
00p991c53|Q1711196|华中科技大学|HUST;华科;华科大;华中大|huazhong-university-science-technology|HUST
0064kty71|Q178972|中山大学|SYSU;中大;广州中山大学|sun-yat-sen-university|=
03rc6as71|Q16947|同济大学|Tongji;同济;同濟大學|tongji-university|=
00wk2mp56|Q2299797|北京航空航天大学|BUAA;Beihang;北航;北京航大;北京航空航天|beihang-university-former-buaa|=
01skt4w74|Q23101|北京理工大学|BIT;北理工;北理|beijing-institute-technology|=
04ct4d772|Q3551770|东南大学|SEU;东大;东南;東南大學|southeast-university|=
041pakw92|Q1074117|中国人民大学|RUC;人大;中国人大;Renmin|renmin-peoples-university-china|=
022k4wk35|Q1604022|北京师范大学|BNU;北师大|beijing-normal-university|=
04w9fbh59|Q4881210|北京邮电大学|BUPT;北邮||BUPT
05qbk4x57|Q6544465|中国科学院大学|UCAS;国科大;中科院大学;University of the Chinese Academy of Sciences|!university-chinese-academy-sciences-ucas|
049tv2d57|Q7568723|南方科技大学|SUSTech;南科大;南方科大|!southern-university-science-technology-sustech|SUSTech
04qr3zq92|Q5971900|电子科技大学|UESTC;成电;电子科大|university-electronic-science-technology-china|UESTC
0530pts50|Q835366|华南理工大学|SCUT;华工;华南理工|south-china-university-technology|South China Univ. of Technology
011ashp19|Q2281517|四川大学|SCU;川大;四川大學|sichuan-university|=
0207yh398|Q604470|山东大学|SDU;山大|shandong-university|=
012tb2g32|Q2031560|天津大学|TJU;天大|tianjin-university|=
01y1kjr75|Q254204|南开大学|NKU;南开|nankai-university|=
023hj5876|Q1477368|大连理工大学|DLUT;大工;大连理工|dalian-university-technology|
00js3aw79|Q1432030|吉林大学|JLU;吉大|jilin-university|=
00mcjh785|Q1153539|厦门大学|XMU;厦大;廈門大學|xiamen-university|=
02n96ep67|Q2034790|华东师范大学|ECNU;华东师大;华师大|east-china-normal-university|=
00f1zfq44|Q5061828|中南大学|CSU;中南|central-south-university|=
023rhb549|Q834857|重庆大学|CQU;重大|chongqing-university|=
01vy4gh70|Q1945756|深圳大学|SZU;深大|!shenzhen-university|=
02d5ks197|Q15934902|香港中文大学（深圳）|CUHK Shenzhen;CUHKSZ;港中深;香港中文大學深圳||CUHK (SZ)
050h0vm43|Q99229082|香港科技大学（广州）|HKUST Guangzhou;HKUST GZ;港科广;港科大广州||HKUST (Guangzhou)
030bhh786|Q3817847|上海科技大学|ShanghaiTech;上科大||=
02vpsdb40|Q13652966|上海纽约大学|NYU Shanghai;NYUSH;上纽||NYU Shanghai
03zmrmn05|Q13562485|西交利物浦大学|XJTLU;西浦||Xi'an Jiaotong-Liverpool University
04sr5ys16|Q1391751|昆山杜克大学|DKU;昆杜||
05hfa4n20|Q28416699|西湖大学|Westlake;西湖||=
02s376052|Q262760|洛桑联邦理工学院|EPFL;洛桑理工;École polytechnique fédérale de Lausanne;Swiss Federal Institute of Technology Lausanne;École Polytechnique Fédérale de Lausanne|!epfl|EPFL
02crff812|Q206702|苏黎世大学|UZH|university-zurich|=
02kkvpp62|Q157808|慕尼黑工业大学|TUM;慕工大;慕尼黑工大;Technische Universität München|technical-university-munich|TU Munich
05591te55|Q55044|慕尼黑大学|LMU;LMU Munich;路德维希马克西米利安大学;Ludwig-Maximilians-Universität München|ludwig-maximilians-universitat-munchen|LMU Munich
04xfq0f34|Q273263|亚琛工业大学|RWTH;RWTH Aachen;亚琛工大|rwth-aachen-university|=
04t3en479|Q309988|卡尔斯鲁厄理工学院|KIT;卡尔斯鲁厄理工|kit-karlsruhe-institute-technology|Karlsruhe Inst. of Technology
02e2c7k09|Q752663|代尔夫特理工大学|TU Delft;TUDelft;代尔夫特理工;Delft|delft-university-technology|TU Delft
04dkp9463|Q214341|阿姆斯特丹大学|UvA;阿大|university-amsterdam|=
02c2kyt77|Q280824|埃因霍温理工大学|TU Eindhoven;TU/e;TUE;埃因霍芬理工大学|eindhoven-university-technology|TU Eindhoven
05f950310|Q833670|鲁汶大学|荷语鲁汶大学;天主教鲁汶大学|ku-leuven|=
026vcq606|Q854280|瑞典皇家理工学院|KTH;皇家理工学院|kth-royal-institute-technology|KTH Royal Inst. of Technology
020hwjq30|Q300980|阿尔托大学|Aalto;阿尔托|aalto-university|=
040af2s02|Q28695|赫尔辛基大学|Helsinki|university-helsinki|=
035b05819|Q186285|哥本哈根大学|Copenhagen;UCPH|university-copenhagen|=
02tyrky19|Q258464|都柏林圣三一大学|TCD;都柏林圣三一学院|trinity-college-dublin-university-dublin|=
05m7pjf47|Q1068258|都柏林大学|UCD;都柏林大学学院|university-college-dublin|=
01nffqt88|Q392904|米兰理工大学|PoliMi;Politecnico di Milano;米理|politecnico-di-milano|Politecnico di Milano
03xjwb503|Q109409389|巴黎萨克雷大学|Paris Saclay;Université Paris-Saclay|!universit-paris-saclay|Université Paris-Saclay
02en5vm52|Q41497113|索邦大学|Sorbonne;Sorbonne Université|sorbonne-university|
057zh3y96|Q7842|东京大学|UTokyo;东京大;東京大学;东大;Todai|university-tokyo|University of Tokyo
02kpeqv85|Q336264|京都大学|Kyoto;KyotoU;京大|kyoto-university|=
035t8zc32|Q651233|大阪大学|Osaka;阪大;Osaka University|osaka-university|
01dq60k83|Q1062129|东北大学（日本）|Tohoku;日本东北大学;東北大学|tohoku-university|=
02kn6nx58|Q815432|庆应义塾大学|Keio;庆应;慶應義塾大学|keio-university|=
05apxxy63|Q39949|韩国科学技术院|KAIST;韩国科学技术学院;韩国科技院|kaist-korea-advanced-institute-science-technology|KAIST
04h9pn542|Q39913|首尔大学|SNU;首尔国立大学;首尔大|seoul-national-university|=
04xysgw12|Q40018|浦项科技大学|POSTECH;浦项工科大学|pohang-university-science-technology-postech|POSTECH
01wjejq96|Q39988|延世大学|Yonsei;延世|yonsei-university|=
047dqcg40|Q39997|高丽大学|高丽|korea-university|=
02qyf5152|Q1661242|印度理工学院孟买分校|IIT Bombay;IITB;印度理工孟买|indian-institute-technology-bombay-iitb|IIT Bombay
049tgcd06|Q1194650|印度理工学院德里分校|IIT Delhi;IITD;印度理工德里|indian-institute-technology-delhi-iitd|IIT Delhi
04dese585|Q948720|印度科学研究所|IISc;Indian Institute of Science|indian-institute-science-0|IISc Bangalore
00rzspn62|Q1142924|马来亚大学|UM;Universiti Malaya;马大|universiti-malaya-um|=
00ntfnx83|Q274486|早稻田大学|Waseda;早稻田;早稲田大学|waseda-university|=
0258gkt32|Q79048705|穆罕默德·本·扎耶德人工智能大学|MBZUAI;阿布扎比人工智能大学||
"""


def require(condition, reason):
    if not condition:
        raise ValueError(reason)


def valid_id(code):
    if not re.fullmatch(r"0[0-9a-hjkmnp-tv-z]{6}[0-9]{2}", code):
        return False
    number = 0
    for char in code[:7]:
        number = number * 32 + "0123456789abcdefghjkmnpqrstvwxyz".index(char)
    return 98 - (number * 100) % 97 == int(code[-2:])


def selection():
    specs = {}
    for line in SELECTION.splitlines():
        code, qid, zh, aliases, slug, hint = line.split("|")
        require(valid_id(code) and code not in specs, f"invalid/duplicate ID: {code}")
        require(re.fullmatch(r"Q[1-9][0-9]*", qid), code)
        specs[code] = (qid, zh, aliases.split(";") if aliases else [], slug.removeprefix("!"), hint)
    return specs


def registry(archive, specs):
    digest = hashlib.sha256()
    with archive.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1 << 20), b""):
            digest.update(chunk)
    require(digest.hexdigest() == ZIP_SHA256, "Expected unmodified Zenodo 25205091 ZIP")
    csv.field_size_limit(2_000_000)
    records = {}
    with ZipFile(archive) as z, z.open("v2.17-2026-12-14-ror-data.csv") as raw:
        for r in csv.DictReader(io.TextIOWrapper(raw, "utf-8", newline="")):
            code = r["id"].removeprefix(PREFIX)
            if code not in specs:
                continue
            require(code not in records and r["status"] == "active"
                    and "education" in r["types"].split(";"), f"not a unique active school: {code}")
            require(specs[code][0] in r["external_ids.type.wikidata.all"].split(";"),
                    f"ROR/Wikidata mismatch: {code}")
            records[code] = r
    require(records.keys() == specs.keys(), f"missing IDs: {specs.keys() - records.keys()}")
    return records


def make_row(code, spec, r):
    _, zh, aliases, slug, hint = spec
    display = r["names.types.ror_display"]
    name = ENGLISH.get(code, display)
    cc = r["locations.geonames_details.country_code"]
    lang = {"CN": "zh", "TW": "zh", "HK": "zh", "MO": "zh", "JP": "ja",
            "KR": "ko", "DE": "de", "FR": "fr", "IT": "it", "NL": "nl"}.get(cc)
    labels = dict(p.split(": ", 1) for p in r["names.types.label"].split("; ") if ": " in p)
    native = labels.get(lang) or (zh if lang == "zh" else display)
    site = SITES.get(code, r["links.type.website"].replace("http://", "https://", 1))
    return dict(id=PREFIX + code, name=name, zh=zh, localName=native,
                country=COUNTRIES[cc], city=r["locations.geonames_details.name"],
                url=site, qsSlug=slug, csrName=name if hint == "=" else hint,
                aliases=aliases, updatedAt=r["admin.last_modified.date"])


def check(rows, specs):
    require(isinstance(rows, list) and len(rows) == len(specs) >= 100, "incomplete catalog")
    fields = set("id name zh localName country city url qsSlug csrName aliases updatedAt".split())
    for row, (code, (_, zh, aliases, slug, hint)) in zip(rows, specs.items()):
        require(set(row) == fields and row["id"] == PREFIX + code, f"schema/order: {code}")
        for field, value in row.items():
            if field == "aliases":
                require(value == aliases and len(set(value)) == len(value), f"aliases: {code}")
            else:
                require(isinstance(value, str) and value == value.strip()
                        and (value or field in ("qsSlug", "csrName")), f"bad {field}: {code}")
        require(row["zh"] == zh and row["country"] in COUNTRIES.values(), code)
        require(row["qsSlug"] == slug and (not slug or re.fullmatch("[a-z0-9]+(-[a-z0-9]+)*", slug)), code)
        require(row["csrName"] == (row["name"] if hint == "=" else hint), code)
        site = urlsplit(row["url"])
        require(site.scheme == "https" and not (site.query or site.fragment)
                and re.fullmatch(r"(?:[a-z0-9-]+\.)+[a-z]{2,}", site.netloc)
                and re.fullmatch(r"[/a-zA-Z0-9._~-]*", site.path), f"invalid official URL: {code}")
        require(date.fromisoformat(row["updatedAt"]) <= date(2026, 12, 14), code)
    for key in ("id", "qsSlug", "csrName"):
        keys = [r[key] for r in rows if r[key]]
        require(len(set(keys)) == len(keys), f"ambiguous {key}")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--check", action="store_true")
    mode.add_argument("--write", action="store_true", help="create a missing schools.json")
    parser.add_argument("--ror", type=Path, help="local pinned ROR ZIP")
    opts = parser.parse_args()
    if opts.write and not opts.ror:
        parser.error("--write requires --ror")
    specs = selection()
    if opts.ror:
        data = registry(opts.ror, specs)
        rows = [make_row(k, v, data[k]) for k, v in specs.items()]
    else:
        rows = json.loads(OUTPUT.read_bytes())
    check(rows, specs)
    text = "[\n" + ",\n".join(json.dumps(r, ensure_ascii=False, separators=(",", ":")) for r in rows) + "\n]\n"
    data = text.encode("utf-8")
    if opts.write:
        with OUTPUT.open("xb") as stream:
            stream.write(data)
    require(OUTPUT.read_bytes().replace(b"\r\n", b"\n") == data, "index differs from canonical output")
    print(f"OK: {len(rows)} schools; {sum(bool(r['qsSlug']) for r in rows)} QS keys; "
          f"{sum(bool(r['csrName']) for r in rows)} name hints; {len(data)} bytes; "
          f"{'pinned ROR' if opts.ror else 'offline'}")


if __name__ == "__main__":
    main()
