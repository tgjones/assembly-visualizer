// https://godbolt.org/z/3ns6nY3nc
struct ArrayInt
{
    int Length;
    int Items[30];
};

__attribute__((noinline))
void CopyAddVectorizable(ArrayInt* dst, ArrayInt* src)
{
    auto srcLength = src->Length;
    for (auto i = 0; i < srcLength; i++)
    {
        dst->Items[i] = src->Items[i] + 1;
    }
}

int main()
{
    ArrayInt values;
    values.Length = 27;
    values.Items[0]  = 42;
    values.Items[1]  = 41;
    values.Items[2]  = 17;
    values.Items[3]  = 8;
    values.Items[4]  = 33;
    values.Items[5]  = 25;
    values.Items[6]  = 4;
    values.Items[7]  = 49;
    values.Items[8]  = 12;
    values.Items[9]  = 37;
    values.Items[10] = 21;
    values.Items[11] = 6;
    values.Items[12] = 44;
    values.Items[13] = 29;
    values.Items[14] = 15;
    values.Items[15] = 3;
    values.Items[16] = 38;
    values.Items[17] = 22;
    values.Items[18] = 47;
    values.Items[19] = 10;
    values.Items[20] = 31;
    values.Items[21] = 19;
    values.Items[22] = 50;
    values.Items[23] = 7;
    values.Items[24] = 26;
    values.Items[25] = 35;
    values.Items[26] = 13;

    ArrayInt dst = values;

    CopyAddVectorizable(&dst, &values);

    return dst.Items[26];
}
