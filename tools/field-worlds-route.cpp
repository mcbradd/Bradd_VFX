// Compile with cl /EHsc /std:c++17 field-worlds-route.cpp in a scratch folder.
#include <iostream>
#include <algorithm>

int main() {
    for (int hz : {30,60,144}) {
        int ticks = 0;
        int position = 0;
        bool unlocked = false;
        for (int display=1; display<=hz*3; ++display) {
            while (ticks < (display*120)/hz) {
                if (position == 96) unlocked = true;
                position = std::min(position+1, unlocked ? 216 : 120);
                ++ticks;
            }
        }
        std::cout << hz << " " << position << " " << ticks << " " << unlocked << "\n";
        if (position != 216 || ticks != 360 || !unlocked) return 1;
    }
}
