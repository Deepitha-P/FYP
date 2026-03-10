from .rs_steganalysis import run as rs_attack
from .chi_square_attack import run as chi_square_attack
from .histogram_analysis import run as histogram_attack
from .sample_pair_analysis import run as spa_attack
from .difference_image_attack import run as difference_attack
from .bit_plane_analysis import run as bit_plane_attack
from .visual_steganalysis import run as visual_attack
from .entropy_analysis import run as entropy_attack
from .noise_analysis import run as noise_attack
from .pixel_correlation_analysis import run as pixel_correlation_attack

SPATIAL_ATTACKS = [
    ("RS Steganalysis", rs_attack),
    ("Chi-Square Attack", chi_square_attack),
    ("Histogram Analysis", histogram_attack),
    ("Sample Pair Analysis", spa_attack),
    ("Difference Image Attack", difference_attack),
    ("Bit Plane Analysis", bit_plane_attack),
    ("Visual Steganalysis", visual_attack),
    ("Entropy Analysis", entropy_attack),
    ("Noise Analysis", noise_attack),
    ("Pixel Correlation Analysis", pixel_correlation_attack),
]
